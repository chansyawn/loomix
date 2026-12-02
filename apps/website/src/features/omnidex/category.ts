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

type CategorizedEntry = { kind: ItemKind } | { memberKind: CollectionMemberKind };

export function catalogCategory(entry: CategorizedEntry): CatalogCategory {
  return categoryByKind["kind" in entry ? entry.kind : entry.memberKind];
}

export function catalogDetailImageAspect(entry: CategorizedEntry) {
  const category = catalogCategory(entry);
  const furnitureSet = "memberKind" in entry && entry.memberKind === "furniture";
  return category === "dishes" || category === "creatures" || furnitureSet
    ? "aspect-2/1"
    : "aspect-square";
}
