import { detailPage, pagePath, parseDetailId } from "@loomix/schema/website-resources";
import type {
  DetailName,
  PageKey,
  WebsiteResourceManifest,
} from "@loomix/schema/website-resources";
import { parsePage } from "@loomix/schema/website-views/documents";

export function createPageReferenceValidator(manifest: WebsiteResourceManifest) {
  const paths = new Set(manifest.files.map((file) => file.path));
  const images = new Set(manifest.images.map(({ file }) => file));
  const regions = new Set<number>();
  const flowerSeries = new Set<number>();
  const searchedRegions = new Set<number>();
  const searchedFlowerSeries = new Set<number>();
  function assertTarget(page: PageKey, name: DetailName, id: number) {
    if (!paths.has(pagePath(manifest.locale, detailPage(name, id))))
      throw new Error(`Missing ${name} destination ${id} in ${page}`);
  }

  function validate(page: PageKey, data: unknown) {
    function visit(value: unknown) {
      if (typeof value === "string" && value.startsWith("assets/") && !images.has(value))
        throw new Error(`Missing image ${value} in ${page}`);
      if (!value || typeof value !== "object") return;
      if (Array.isArray(value)) {
        value.forEach(visit);
        return;
      }
      if ("cookingProductId" in value && typeof value.cookingProductId === "number")
        assertTarget(page, "catalog", value.cookingProductId);
      if ("browsable" in value && value.browsable === true) {
        const id = "id" in value ? value.id : "itemId" in value ? value.itemId : undefined;
        if (typeof id === "number") assertTarget(page, "catalog", id);
      }
      Object.values(value).forEach(visit);
    }
    function read<Key extends PageKey>(key: Key) {
      const document = parsePage(key, data);
      visit(document);
      return document;
    }
    const check = (name: DetailName, rows: readonly { id: number }[]) =>
      rows.forEach(({ id }) => assertTarget(page, name, id));
    const checkDestination = (
      name: "catalog" | "vignettes",
      { params }: { params: { id: string } },
    ) => assertTarget(page, name, Number(params.id));
    if (page.startsWith("details/")) {
      const [, name, rawId] = page.split("/");
      const id = parseDetailId(rawId!)!;
      switch (name) {
        case "catalog": {
          const { model, overview, owner, relations, uses } = read(detailPage(name, id));
          for (const group of model.navigation) check("catalog", group.entries);
          check("catalog", overview.memberships);
          if (owner) check("neighbors", [owner]);
          if (uses)
            for (const { destination } of [...uses.crafting, ...uses.cooking])
              checkDestination("catalog", destination);
          if (model.category === "miscellaneous")
            for (const { destination } of model.payments?.rows ?? [])
              if (destination) checkDestination("catalog", destination);
          if (relations) {
            check("islets", relations.islets);
            for (const gift of relations.gifts) check("neighbors", gift.neighbors);
            check("vignettes", relations.vignettes.related);
            for (const { destination } of relations.vignettes.placements)
              checkDestination("vignettes", destination);
          }
          break;
        }
        case "neighbors": {
          const { neighbor, islets, vignettes } = read(detailPage(name, id));
          check("islets", islets.islets);
          check("vignettes", vignettes);
          for (const preference of neighbor.preferences)
            for (const { recordId } of preference.items)
              if (recordId !== null) assertTarget(page, "catalog", recordId);
          break;
        }
        case "islets": {
          const islet = read(detailPage(name, id));
          for (const region of islet.regions) check("neighbors", region.neighbors);
          break;
        }
        case "vignettes": {
          const vignette = read(detailPage(name, id));
          if (vignette.neighbor) check("neighbors", [vignette.neighbor]);
          if (vignette.creature?.browsable) check("catalog", [vignette.creature]);
          break;
        }
      }
      return;
    }
    switch (page) {
      case "lists/catalog":
        check("catalog", read(page).rows);
        break;
      case "lists/furniture": {
        const { items, sets } = read(page);
        check("catalog", [...items, ...sets]);
        break;
      }
      case "lists/dress-up": {
        const { items, outfits, appearances, neighborOutfit, toolSkins } = read(page);
        check("catalog", [...items, ...outfits, ...appearances, ...neighborOutfit, ...toolSkins]);
        break;
      }
      case "lists/creatures":
      case "lists/dishes": {
        const { items, series } = read(page);
        check("catalog", [...items, ...series]);
        break;
      }
      case "lists/plants": {
        const { items, series, seeds, stocks } = read(page);
        check("catalog", [...items, ...series, ...seeds, ...stocks]);
        break;
      }
      case "lists/miscellaneous": {
        const { items, utilities } = read(page);
        check("catalog", [...items, ...utilities]);
        break;
      }
      case "lists/neighbors":
        check("neighbors", read(page).neighbors);
        break;
      case "lists/starsea": {
        const list = read(page);
        for (const { id } of list.regions) regions.add(id);
        check("islets", list.islets);
        break;
      }
      case "lists/vignettes":
        check("vignettes", read(page));
        break;
      case "home/birthdays":
        check("neighbors", read(page));
        break;
      case "tools/flowers":
        for (const series of read(page)) {
          flowerSeries.add(series.id);
          check("catalog", [series, ...series.members]);
          const members = new Set(series.members.map(({ id }) => id));
          for (const { parentItemIds, productItemId } of series.recipes)
            for (const id of [...parentItemIds, productItemId])
              if (!members.has(id)) throw new Error(`Missing flower ${id} in series ${series.id}`);
        }
        break;
      case "tools/hair-dyeing":
        check(
          "catalog",
          read(page).flowers.filter((flower) => flower.browsable !== false),
        );
        break;
      case "search-index": {
        const targets = new Set<string>();
        for (const { kind, id } of read(page)) {
          const target = `${kind}/${id}`;
          if (targets.has(target)) throw new Error(`Duplicate search target ${target}`);
          targets.add(target);
          switch (kind) {
            case "item":
            case "collection":
            case "recipe":
              assertTarget(page, "catalog", id);
              break;
            case "flowerSeries":
              searchedFlowerSeries.add(id);
              break;
            case "region":
              searchedRegions.add(id);
              break;
            case "neighbor":
              assertTarget(page, "neighbors", id);
              break;
            case "islet":
              assertTarget(page, "islets", id);
              break;
            case "vignette":
              assertTarget(page, "vignettes", id);
              break;
          }
        }
        break;
      }
    }
  }
  function finish() {
    for (const id of searchedRegions)
      if (!regions.has(id)) throw new Error(`Missing region ${id} in starsea list`);
    for (const id of searchedFlowerSeries)
      if (!flowerSeries.has(id)) throw new Error(`Missing flower series ${id} in flowers tool`);
  }
  return { validate, finish };
}
