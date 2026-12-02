import type { CollectionMemberKind, ItemKind } from "@loomix/schema/catalog";

export const categoryNames = {
  furniture: "家具",
  clothing: "服饰",
  neighborOutfit: "友邻服饰",
  creatures: "生物",
  plants: "植物",
  dishes: "烹饪",
  miscellaneous: "杂物",
} as const;
export type CatalogCategory = keyof typeof categoryNames;

export function catalogDetailImageAspect(category: CatalogCategory) {
  return category === "dishes" || category === "creatures" ? "aspect-2/1" : "aspect-square";
}

const categoryByKind = {
  furniture: "furniture",
  inspoCard: "furniture",
  clothing: "clothing",
  appearance: "clothing",
  appearanceUnlockCard: "clothing",
  neighborOutfit: "neighborOutfit",
  creature: "creatures",
  plant: "plants",
  growthStage: "plants",
  cropPlant: "plants",
  flowerPlant: "plants",
  seed: "plants",
  dish: "dishes",
  cookingRecipeItem: "dishes",
  material: "miscellaneous",
  utilityItem: "miscellaneous",
  neighborHouseBlueprint: "miscellaneous",
  reference: "miscellaneous",
} as const satisfies Record<ItemKind, CatalogCategory>;

export function catalogCategory(
  entry: { kind: ItemKind } | { memberKind: CollectionMemberKind },
): CatalogCategory {
  return categoryByKind["kind" in entry ? entry.kind : entry.memberKind];
}
