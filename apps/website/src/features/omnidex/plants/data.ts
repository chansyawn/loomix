import { loadOmnidexIndexes } from "../data/load";
import type { OmnidexIndexes } from "../data/indexes";
import { buildPlantsData } from "./catalog";
import type { PlantsData } from "./model";
export type { PlantsData } from "./model";

export function projectPlants({
  catalog,
  imageIndex,
  ingredientItemsById,
  tagIndex,
  cards,
  icons,
}: OmnidexIndexes): PlantsData {
  const data = buildPlantsData(catalog, imageIndex, ingredientItemsById, tagIndex, cards.byId);
  return { ...data, categoryIcons: icons.tabs.get(2)?.byName };
}

export async function loadPlants() {
  return projectPlants(await loadOmnidexIndexes());
}
