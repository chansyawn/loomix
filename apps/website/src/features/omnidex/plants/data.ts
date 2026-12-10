import { readWebsiteView, websiteViews } from "@/features/resources/views";
import type { View } from "./search";
import { loadOmnidexIndexes } from "../data/load";
import type { OmnidexIndexes } from "../data/indexes";
import { buildPlantsData } from "./catalog";
import { filterGroups } from "./query";
import type { PlantsData } from "./model";
export type { PlantsData } from "./model";

export function projectPlants({
  catalog,
  imageIndex,
  ingredientItemsById,
  tagIndex,
  icons,
}: OmnidexIndexes): PlantsData {
  const data = buildPlantsData(catalog, imageIndex, ingredientItemsById, tagIndex);
  return { ...data, categoryIcons: icons.tabs.get(2)?.byName };
}

export function projectPlantsView(data: PlantsData, view: View) {
  const { items, series, seeds, stocks, itemRefs, categoryIcons } = data;
  const productIds = new Set(view === "seeds" ? seeds.flatMap((seed) => seed.plantIds) : []);
  return {
    items: view === "items" ? items : [],
    series: view === "harvestablePlants" ? [] : series,
    seeds: view === "seeds" ? seeds : [],
    stocks: view === "harvestablePlants" ? stocks : [],
    itemRefs: new Map([...itemRefs].filter(([id]) => productIds.has(id))),
    stageSeedsById: new Map<never, never>(),
    sourceTreesByItemId: new Map<never, never>(),
    categoryIcons,
    facets: filterGroups(data, view),
    viewCounts: {
      items: items.length,
      series: series.length,
      seeds: seeds.length,
      harvestablePlants: stocks.length,
    },
  };
}

export async function loadPlants(
  view: View,
): Promise<
  PlantsData & { viewCounts?: Record<View, number>; facets?: ReturnType<typeof filterGroups> }
> {
  if (websiteViews)
    return readWebsiteView<ReturnType<typeof projectPlantsView>>(`lists/plants/${view}`);
  return projectPlants(await loadOmnidexIndexes());
}
