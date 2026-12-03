import type { OmnidexIndexes } from "../data/indexes.ts";
import { buildPlantsData } from "./catalog.ts";
import type { PlantsData } from "./model.ts";
export type { PlantsData } from "./model.ts";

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
