import { defineSort } from "@/features/omnidex/sort";
import { z } from "zod";
import type { IngredientTag } from "./tag-source";

const ingredientSort = defineSort("name", "recipes");
export const ingredientSortOptions = ingredientSort.options;

export const ingredientTagIdsSchema = z
  .array(z.unknown())
  .catch([])
  .transform((values) => [
    ...new Set(
      values.filter(
        (value): value is string =>
          typeof value === "string" &&
          /^[1-9]\d*$/.test(value) &&
          Number.isSafeInteger(Number(value)),
      ),
    ),
  ]);

export const ingredientsQuerySchema = z.object({
  q: z.string().catch("").default(""),
  sort: ingredientSort.schema,
  ingredientCategories: ingredientTagIdsSchema.default([]),
  ingredientColors: ingredientTagIdsSchema.default([]),
  ingredientQualities: ingredientTagIdsSchema.default([]),
});
export type IngredientsQuery = z.output<typeof ingredientsQuerySchema>;
export const emptyIngredientsQuery = (): IngredientsQuery => ingredientsQuerySchema.parse({});

export function ingredientFiltersForTag(
  tag: Pick<IngredientTag, "id" | "group">,
): Partial<IngredientsQuery> {
  return { [tag.group]: [String(tag.id)] } as Partial<IngredientsQuery>;
}

export function compactIngredientsQuery(query: IngredientsQuery): Partial<IngredientsQuery> {
  return {
    ...(query.q ? { q: query.q } : {}),
    ...(query.sort !== "original" ? { sort: query.sort } : {}),
    ...(query.ingredientCategories.length
      ? { ingredientCategories: query.ingredientCategories }
      : {}),
    ...(query.ingredientColors.length ? { ingredientColors: query.ingredientColors } : {}),
    ...(query.ingredientQualities.length ? { ingredientQualities: query.ingredientQualities } : {}),
  };
}
