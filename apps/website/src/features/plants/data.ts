import { readOmnidexTab } from "@/features/resources/views";
import type { View } from "./search";
import type { OmnidexTabDocument } from "@loomix/schema/website-resources";
import type { OmnidexIndexes } from "@/features/omnidex/data/indexes";
import { cardSummary, imageSummary } from "@/features/omnidex/data/entry";
import { optionImages } from "@/features/omnidex/data/concept-images";
import { buildPlantsData } from "./catalog";
import { filterGroups } from "./query";
import { plantSeedHarvestCount, type PlantItem, type PlantsData, type PlantSeries } from "./model";
export type { PlantsData } from "./model";

export type PlantsTab<V extends View = View> = OmnidexTabDocument<`plants/${V}`>;
type TabSource = Pick<
  PlantsData,
  "items" | "series" | "seeds" | "stocks" | "itemRefs" | "groupIcons"
>;
export function projectPlants({
  catalog,
  imageIndex,
  ingredientItemsById,
  tagIndex,
  icons,
}: OmnidexIndexes): PlantsData {
  const data = buildPlantsData(catalog, imageIndex, ingredientItemsById, tagIndex);
  const groupIcons = icons.tabs.get(2)?.byId;
  return { ...data, groupIcons: groupIcons && optionImages(groupIcons) };
}

function plantRow(entry: PlantItem | PlantSeries) {
  return {
    ...cardSummary(entry),
    description: entry.description,
    flowerColors: entry.summary.flowerColors,
    seeds: entry.summary.seeds.map(imageSummary),
  };
}

function memberships(series: PlantSeries[]) {
  return series.map(({ id, name, plantIds }) => ({ id, name, plantIds }));
}

const projectTab: {
  [V in View]: (
    source: TabSource,
    common: Pick<PlantsTab, "facets" | "viewCounts">,
  ) => PlantsTab<V>;
} = {
  items: ({ items, series }, common) => ({
    ...common,
    view: "items",
    rows: items.map((item) => ({
      ...plantRow(item),
      classificationTags: item.classificationTags,
      group: item.group,
      originGalaxy: item.originGalaxy,
      harvestCount: item.harvestCount,
    })),
    series: memberships(series),
  }),
  series: ({ series }, common) => ({
    ...common,
    view: "series",
    rows: series.map((entry) => ({
      ...plantRow(entry),
      categories: entry.summary.categories,
      galaxies: entry.summary.galaxies,
      harvestCounts: entry.summary.harvestCounts,
      memberCount: entry.plantIds?.length ?? null,
    })),
  }),
  seeds: ({ seeds, series, itemRefs }, common) => ({
    ...common,
    view: "seeds",
    rows: seeds.map((seed) => ({
      ...cardSummary(seed),
      description: seed.description,
      harvestCount: plantSeedHarvestCount(seed),
      productIds: seed.plantIds,
    })),
    series: memberships(series),
    products: [...new Set(seeds.flatMap((seed) => seed.plantIds))].flatMap((id) => {
      const item = itemRefs.get(id);
      return item ? [{ ...imageSummary(item), browsable: item.browsable, card: item.card }] : [];
    }),
  }),
  stocks: ({ stocks }, common) => ({
    ...common,
    view: "stocks",
    rows: stocks.map((stock) => ({
      ...cardSummary(stock),
      stockCategory: stock.stockCategory,
      harvest: "harvest" in stock ? imageSummary(stock.harvest) : undefined,
    })),
  }),
};

export function projectPlantsView<V extends View>(data: TabSource, view: V): PlantsTab<V> {
  return projectTab[view](data, {
    facets: filterGroups(data, view),
    viewCounts: {
      items: data.items.length,
      series: data.series.length,
      seeds: data.seeds.length,
      stocks: data.stocks.length,
    },
  });
}

export function loadPlants<V extends View>(view: V): Promise<PlantsTab<V>> {
  return readOmnidexTab(`plants/${view}`);
}
