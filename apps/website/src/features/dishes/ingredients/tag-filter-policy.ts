export const INGREDIENT_TAG_GROUPS = [
  { key: "ingredientCategories", label: "分类", rootName: null },
  { key: "ingredientColors", label: "颜色", rootName: "食材_颜色" },
  { key: "ingredientQualities", label: "食材品质", rootName: "食材_品阶" },
] as const;

export type IngredientTagGroupKey = (typeof INGREDIENT_TAG_GROUPS)[number]["key"];
