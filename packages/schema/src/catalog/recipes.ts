import { z } from "zod";
import { IdSchema, NullableTextSchema } from "../common/identity.ts";

export type IngredientExpression =
  | { kind: "tag"; tagId: number }
  | { kind: "all"; terms: IngredientExpression[] }
  | { kind: "any"; terms: IngredientExpression[] };
export const IngredientExpressionSchema: z.ZodType<IngredientExpression> = z.lazy(() =>
  z.discriminatedUnion("kind", [
    z.strictObject({ kind: z.literal("tag"), tagId: IdSchema }),
    z.strictObject({ kind: z.literal("all"), terms: IngredientExpressionSchema.array().min(2) }),
    z.strictObject({ kind: z.literal("any"), terms: IngredientExpressionSchema.array().min(2) }),
  ]),
);
const position = z.number().int().min(1).max(4);
export const RecipeSlotSchema = z.discriminatedUnion("kind", [
  z.strictObject({ position, kind: z.literal("item"), itemId: IdSchema }),
  z.strictObject({
    position,
    kind: z.literal("tags"),
    expression: IngredientExpressionSchema,
    itemIds: IdSchema.array().refine((ids) =>
      ids.every((id, index) => !index || id > ids[index - 1]!),
    ),
  }),
]);
export const CookingChanceSourceSchema = z
  .strictObject({
    dishCategory: z.string().min(1),
    minChefLevel: IdSchema,
    increasedChanceAtChefLevel: IdSchema,
  })
  .refine((source) => source.increasedChanceAtChefLevel > source.minChefLevel);
export const UnlockConditionSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("chefLevelGreaterOrEqual"), level: IdSchema }),
  z.strictObject({ kind: z.literal("learnCookRecipeInCategory"), categoryId: IdSchema }),
]);
export const TastesSchema = z.array(z.enum(["sweet", "salty"])).min(1);
export const CookingRecipeSchema = z.strictObject({
  difficultyId: IdSchema.nullable(),
  cookwareId: IdSchema.nullable(),
  difficulty: NullableTextSchema,
  unlockCondition: UnlockConditionSchema.nullable(),
  cookware: NullableTextSchema,
  tastes: TastesSchema.nullable(),
  slots: RecipeSlotSchema.array().refine((slots) =>
    slots.every((slot, index) => !index || slot.position > slots[index - 1]!.position),
  ),
  chanceSource: CookingChanceSourceSchema.nullable(),
});
export const ItemAmountSchema = z.strictObject({ itemId: IdSchema, quantity: IdSchema });
export const CraftingRecipeSchema = z.strictObject({
  productItemId: IdSchema,
  craftingMaterials: ItemAmountSchema.array().min(1).nullable(),
});

export type RecipeSlot = z.infer<typeof RecipeSlotSchema>;
export type CookingChanceSource = z.infer<typeof CookingChanceSourceSchema>;
export function recipeSlotItemIds(slot: RecipeSlot): number[] {
  return slot.kind === "item" ? [slot.itemId] : slot.itemIds;
}
export type UnlockCondition = z.infer<typeof UnlockConditionSchema>;
export type CookingRecipe = z.infer<typeof CookingRecipeSchema>;
export type CraftingRecipe = z.infer<typeof CraftingRecipeSchema>;
export type ItemAmount = z.infer<typeof ItemAmountSchema>;

export function ingredientExpressionTagIds(expression: IngredientExpression): number[] {
  return expression.kind === "tag"
    ? [expression.tagId]
    : expression.terms.flatMap(ingredientExpressionTagIds);
}
