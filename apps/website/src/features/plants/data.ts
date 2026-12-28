import { loadPageView, type PageView } from "@/features/resources/page-view";
import type { View } from "./search";
import type { OmnidexTabDocument } from "@loomix/schema/website-resources";
import type { OmnidexIndexes } from "@/features/omnidex/data/indexes";
import { entrySummary } from "@/features/omnidex/data/entry";
import { buildPlantsData } from "./catalog";
import { filterGroups } from "./query";
import { plantSeedHarvestCount, type PlantItem, type PlantsData, type PlantSeries } from "./model";
export type { PlantsData } from "./model";

export type PlantsTab<V extends View = View> = OmnidexTabDocument<`plants/${V}`>;
type TabSource = Pick<PlantsData, "items" | "series" | "seeds" | "stocks" | "itemRefs">;
export function projectPlants({
  catalog,
  imageIndex,
  ingredientItemsById,
  tagIndex,
}: OmnidexIndexes): PlantsData {
  return buildPlantsData(catalog, imageIndex, ingredientItemsById, tagIndex);
}

function plantRow(entry: PlantItem | PlantSeries) {
  return {
    ...entrySummary(entry),
    description: entry.description,
    flowerColors: entry.summary.flowerColors,
    seeds: entry.summary.seeds.map(entrySummary),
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
      areaLoad: item.areaLoad ?? null,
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
      ...entrySummary(seed),
      description: seed.description,
      harvestCount: plantSeedHarvestCount(seed),
      areaLoad: seed.areaLoad,
      productIds: seed.plantIds,
    })),
    series: memberships(series),
    products: [...new Set(seeds.flatMap((seed) => seed.plantIds))].flatMap((id) => {
      const item = itemRefs.get(id);
      return item ? [{ ...entrySummary(item), browsable: item.browsable, card: item.card }] : [];
    }),
  }),
  stocks: ({ stocks }, common) => ({
    ...common,
    view: "stocks",
    rows: stocks.map((stock) => ({
      ...entrySummary(stock),
      stockCategory: stock.stockCategory,
      areaLoad: stock.areaLoad,
      harvest: "harvest" in stock ? stock.harvest : undefined,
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

export function loadPlants<V extends View>(view: V): Promise<PageView<PlantsTab<V>>> {
  return loadPageView<PlantsTab<V>>(`plants/${view}`);
}
