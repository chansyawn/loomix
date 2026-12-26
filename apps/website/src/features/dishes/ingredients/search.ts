import { searchTerm } from "@/features/wiki-pages/list-page/search";
import { idList } from "@/features/omnidex/filters/search-fields";
import { defineSort } from "@/features/wiki-pages/list-page/sort";
import { z } from "zod";
import type { IngredientTag } from "./tag-source";

const ingredientSort = defineSort("name", "recipes");
export const ingredientSortOptions = ingredientSort.options;

export const ingredientFilters = {
  themeSeasons: idList,
  ingredientCategories: idList,
  ingredientColors: idList,
  ingredientQualities: idList,
};
export const ingredientsQuerySchema = z.object({
  q: searchTerm,
  sort: ingredientSort.schema,
  ...ingredientFilters,
});
export type IngredientsQuery = z.output<typeof ingredientsQuerySchema>;
export const emptyIngredientsQuery = (): IngredientsQuery => ingredientsQuerySchema.parse({});

export function ingredientFiltersForTag(
  tag: Pick<IngredientTag, "id" | "group">,
): Partial<IngredientsQuery> {
  return { [tag.group]: [String(tag.id)] } as Partial<IngredientsQuery>;
}
