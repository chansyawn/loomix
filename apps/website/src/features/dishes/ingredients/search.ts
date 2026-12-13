import { searchTerm } from "@/features/wiki-pages/list-page/search";
import { defineSort } from "@/features/wiki-pages/list-page/sort";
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
  q: searchTerm,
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
