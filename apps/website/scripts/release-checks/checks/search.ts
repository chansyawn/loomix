import { catalogCardTarget } from "@loomix/schema/catalog";
import { hasCatalogItemDetail } from "@loomix/schema/website-resources";
import type { ReleaseCheck } from "../types.ts";

export const searchCheck: ReleaseCheck = {
  id: "global-search/destinations",
  run({ dataset, searchIndex }) {
    const { catalog, neighbors, starsea, vignettes } = dataset;
    const expected = {
      road: dataset.construction.roads.filter((entry) => entry.unlockItemId === null),
      decalGroup: dataset.construction.decalGroups.filter((entry) => entry.unlockItemId === null),
      decal: dataset.construction.decals,
      item: catalog.items.filter(hasCatalogItemDetail),
      blueprint: catalog.items.filter((item) => item.kind === "neighborHouseBlueprint"),
      collection: catalog.collections,
      neighbor: neighbors.neighbors,
      themeSeason: dataset.themeSeasons,
      region: starsea.regions,
      islet: starsea.islets,
      vignette: vignettes.templates,
      flowerSeries: catalog.collections.filter(
        (series) => series.memberKind === "plant" && series.flowerBreeding,
      ),
    };
    const validTargets = new Set(
      Object.entries(expected).flatMap(([kind, records]) =>
        records.map((row) => `${kind}/${row.id}`),
      ),
    );
    const items = new Map(catalog.items.map((item) => [item.id, item]));
    const cards = new Map(
      catalog.items.flatMap((item) => {
        const relation = catalogCardTarget(item, items);
        return relation ? [[item.id, relation] as const] : [];
      }),
    );
    const seen = new Set<string>();
    const issues = [];
    for (const record of searchIndex) {
      const { kind, id } = record;
      const path = `${kind}/${id}`;
      if (kind === "decal") {
        const group = dataset.construction.decalGroups.find((entry) => entry.id === record.groupId);
        if (
          !group ||
          group.unlockItemId !== record.unlockItemId ||
          !expected.decal.some((decal) => decal.id === id && decal.groupId === group.id)
        )
          issues.push({ path, message: "印花搜索目的地与所属组不符" });
      }
      const card = kind === "card" ? cards.get(id) : undefined;
      const valid =
        kind === "card"
          ? card?.card.kind === record.cardKind && card.target.id === record.targetId
          : validTargets.has(path);
      if (!valid || seen.has(path)) issues.push({ path, message: "搜索目的地无效或重复" });
      seen.add(path);
    }
    for (const { id } of expected.blueprint) {
      const path = `blueprint/${id}`;
      const entry = searchIndex.find((row) => row.kind === "blueprint" && row.id === id);
      if (
        entry?.kind !== "blueprint" ||
        !neighbors.neighbors.some(
          (neighbor) =>
            neighbor.id === entry.neighborId &&
            neighbor.house?.stages.some((stage) => stage.upgrade?.blueprint.itemId === id),
        )
      )
        issues.push({ path, message: "图纸缺少对应的友邻房屋" });
    }
    for (const kind of ["road", "decalGroup", "decal"] as const)
      for (const { id } of expected[kind])
        if (!seen.has(`${kind}/${id}`))
          issues.push({ path: `${kind}/${id}`, message: "缺少建设样式搜索记录" });
    for (const season of expected.themeSeason) {
      const path = `themeSeason/${season.id}`;
      if (!seen.has(path)) issues.push({ path, message: "缺少奇季搜索记录" });
    }
    for (const id of cards.keys()) {
      const path = `card/${id}`;
      if (!seen.has(path)) issues.push({ path, message: "缺少卡片搜索记录" });
    }
    return { issues, summary: `${seen.size} 个搜索目的地` };
  },
};
