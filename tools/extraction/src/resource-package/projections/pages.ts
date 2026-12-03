import type { Dataset } from "@loomix/schema/dataset";
import type { ImageIndex } from "@loomix/schema/assets";
import { hasCatalogItemDetail } from "@loomix/schema/catalog";
import { buildSearchIndex, detailPage, staticPages } from "@loomix/schema/website-resources";
import type { PageKey } from "@loomix/schema/website-resources";
import { packIngredients } from "@loomix/schema/website-views/documents";
import type { PageData } from "@loomix/schema/website-views/documents";
import { createCatalogIndex } from "@loomix/schema/website-views/omnidex/data/catalog";
import { CATALOG_TAG_FILTER_POLICY } from "@loomix/schema/website-views/omnidex/data/tag-filter-policy";
import { createCatalogDetailData } from "@loomix/schema/website-views/omnidex/entry-detail/data";
import type { PlantItem, PlantSummary } from "@loomix/schema/website-views/omnidex/plants/model";
import { flowerHybridizationSeries } from "@loomix/schema/website-views/omnidex/plants/flower-hybridization-series";
import { neighborAvatar } from "@loomix/schema/website-views/neighbors/portrait";
import { toNeighborsView } from "@loomix/schema/website-views/neighbors/view";
import {
  neighborEncounterIslets,
  toStarseaDetail,
  toStarseaList,
} from "@loomix/schema/website-views/starsea/view";
import {
  neighborVignettes,
  toVignetteDetail,
  toVignetteList,
} from "@loomix/schema/website-views/vignettes/view";
import { projectDyeingTool } from "@loomix/schema/website-views/tools/hair-dyeing/model";
import { projectCatalogDetails } from "./catalog.ts";

export function expectedPages({ catalog, neighbors, starsea, vignettes }: Dataset): PageKey[] {
  const islets = new Set(
    starsea.regions.flatMap((region) => [
      ...region.explorationIsletIds,
      ...region.encounters.flatMap((encounter) => encounter.candidateIsletIds ?? []),
    ]),
  );
  return [
    ...staticPages,
    ...[...catalog.items.filter(hasCatalogItemDetail), ...catalog.collections].map(({ id }) =>
      detailPage("catalog", id),
    ),
    ...neighbors.neighbors.map(({ id }) => detailPage("neighbors", id)),
    ...[...islets].map((id) => detailPage("islets", id)),
    ...vignettes.templates.map(({ id }) => detailPage("vignettes", id)),
  ].sort();
}

export function projectCatalogList({ rows, tags }: ReturnType<typeof createCatalogIndex>) {
  return {
    rows: rows.flatMap(({ record, ...row }) => ("memberKind" in record ? [] : [row])),
    tags: tags.document,
  };
}

function entries<Key, Value>(map?: ReadonlyMap<Key, Value>): [Key, Value][] | undefined {
  return map && [...map];
}

function plantListSummary({
  categories,
  galaxies,
  flowerColors,
  harvestCounts,
  seeds,
}: PlantSummary) {
  return {
    categories,
    galaxies,
    flowerColors,
    harvestCounts,
    seeds: seeds.map(({ id, name, image }) => ({ id, name, image })),
  };
}

function plantSummary({ summary, treeDrops: _treeDrops, ...row }: PlantItem) {
  return { ...row, summary: plantListSummary(summary) };
}

export function projectPages(
  dataset: Dataset,
  imageIndex: ImageIndex,
  emit: <Key extends PageKey>(page: Key, value: PageData<Key>) => void,
) {
  const { catalog, neighbors, starsea, vignettes, gameplayTags, hairDyeing } = dataset;
  const index = createCatalogIndex(catalog, imageIndex, gameplayTags, {
    tagPolicy: CATALOG_TAG_FILTER_POLICY,
  });
  const data = createCatalogDetailData(index);
  const { view } = data;
  const { image } = index;
  const catalogDetails = projectCatalogDetails(dataset, data);
  emit("lists/catalog", projectCatalogList(index));

  const { categoryIcons: furnitureCategories, typeIcons, sets, items: furniture } = view.furniture;
  emit("lists/furniture", {
    categoryIcons: entries(furnitureCategories),
    typeIcons: entries(typeIcons),
    sets,
    items: furniture.map(({ inspoCards: _inspoCards, ...row }) => row),
  });
  const { categoryIcons: dressUpCategories, partIcons, ...dressUp } = view.dressUp;
  emit("lists/dress-up", {
    ...dressUp,
    categoryIcons: entries(dressUpCategories),
    partIcons: entries(partIcons),
  });
  const { categoryIcons: creatureCategories, habitIcons, ...creatures } = view.creatures;
  emit("lists/creatures", {
    ...creatures,
    categoryIcons: entries(creatureCategories),
    habitIcons: entries(habitIcons),
  });
  const { categoryIcons: plantCategories, stocks, series, items, seeds, itemRefs } = view.plants;
  const seedProductIds = new Set(seeds.flatMap((seed) => seed.plantIds));
  emit("lists/plants", {
    categoryIcons: entries(plantCategories),
    stocks: stocks.map((stock) =>
      "harvest" in stock ? { ...stock, harvest: plantSummary(stock.harvest) } : stock,
    ),
    series: series.map(({ flowerHybridization: _hybridization, summary, ...row }) => ({
      ...row,
      summary: plantListSummary(summary),
    })),
    items: items.map(plantSummary),
    seeds,
    itemRefs: [...itemRefs].filter(([id]) => seedProductIds.has(id)),
  });
  const {
    difficultyIcons,
    cookwareIcons,
    effectIcons,
    items: dishes,
    series: dishSeries,
  } = view.dishes;
  emit("lists/dishes", {
    difficultyIcons: entries(difficultyIcons),
    cookwareIcons: entries(cookwareIcons),
    effectIcons: entries(effectIcons),
    items: dishes.map(({ slots: _slots, recipeItems: _recipeItems, ...dish }) => dish),
    series: dishSeries,
    ingredients: packIngredients(data.ingredients),
  });
  emit("lists/miscellaneous", { items: view.miscellaneous, utilities: view.utilityItems });

  const neighborView = toNeighborsView(
    neighbors,
    image,
    catalog,
    gameplayTags,
    index.indexes.icons.giftPreferences.byId,
  );
  emit("lists/neighbors", {
    galaxies: neighborView.galaxies,
    neighbors: neighborView.neighbors.map(({ id, name, stars, galaxies, portrait }) => ({
      id,
      name,
      stars,
      galaxies,
      portrait,
    })),
  });
  const starseaList = toStarseaList(starsea, imageIndex);
  emit("lists/starsea", starseaList);
  emit("lists/vignettes", toVignetteList(vignettes, imageIndex));
  emit(
    "home/birthdays",
    neighbors.neighbors.flatMap((neighbor) =>
      neighbor.profile.birthday
        ? [{ ...neighborAvatar(neighbor, image), ...neighbor.profile.birthday }]
        : [],
    ),
  );
  const plantsById = new Map(items.map((item) => [item.id, item]));
  emit(
    "tools/flowers",
    series
      .flatMap((group) => flowerHybridizationSeries(group, plantsById))
      .sort((left, right) => left.id - right.id),
  );
  emit("tools/hair-dyeing", projectDyeingTool(hairDyeing, catalog, image));
  emit("search-index", buildSearchIndex(dataset));

  for (const { id } of index.rows) emit(detailPage("catalog", id), catalogDetails(id));
  for (const neighbor of neighborView.neighbors)
    emit(detailPage("neighbors", neighbor.id), {
      neighbor,
      islets: neighborEncounterIslets(starsea, neighbor.id, image),
      vignettes: neighborVignettes(vignettes, neighbor.id, image),
    });
  for (const { id } of starseaList.islets) {
    const detail = toStarseaDetail(id, starsea, imageIndex, catalog, neighbors);
    if (!detail) throw new Error(`Missing islet detail ${id}`);
    emit(detailPage("islets", id), detail);
  }
  for (const { id } of vignettes.templates) {
    const detail = toVignetteDetail(id, {
      vignettes,
      imageIndex,
      catalog,
      neighbors,
      gameplayTags,
    });
    if (!detail) throw new Error(`Missing vignette detail ${id}`);
    emit(detailPage("vignettes", id), detail);
  }
}
