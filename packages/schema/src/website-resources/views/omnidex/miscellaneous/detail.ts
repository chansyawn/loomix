import { sourceTreesForItem } from "../plants/model.ts";
import type { OmnidexProjections } from "../data/projections.ts";
import { buildIngredientsData, ingredientUsage } from "../ingredients/model.ts";

export function buildMiscellaneousDetail(
  collection: OmnidexProjections,
  id: number,
  ingredients = buildIngredientsData(collection),
) {
  const record =
    collection.miscellaneous.find((item) => item.id === id) ??
    collection.utilityItems.find((item) => item.id === id);
  if (!record) throw new Error(`Missing detail record ${id}`);
  return {
    record,
    sourceTrees: sourceTreesForItem(collection.plants, id),
    cooking: ingredientUsage(ingredients, id),
    furnitureUses: collection.furnitureUsesByMaterialId.get(id) ?? [],
  };
}

export type MiscellaneousDetail = ReturnType<typeof buildMiscellaneousDetail>;
