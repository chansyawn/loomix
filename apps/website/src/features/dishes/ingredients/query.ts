import { sortRecords } from "@/features/wiki-pages/list-page/sort";
import { createNameMatcher } from "@/features/name-search/matcher";
import type { FilterGroup } from "@/features/omnidex/filters/filter-panel";
import type { IngredientBrowseData } from "./model";
import type { IngredientsQuery } from "./search";
import {
  ingredientFilterGroups as buildIngredientFilterGroups,
  ingredientSelectedIds,
  ingredientTagCounts,
  ingredientTagMatcher,
  normalizeIngredientSelection,
} from "./tag-filter";
import type { IngredientTagCounts, IngredientTagSelection } from "./tag-filter";
import type { IngredientTagGroupKey } from "./tag-filter-policy";

export function ingredientFilterGroups(
  data: IngredientBrowseData,
  counts: IngredientTagCounts,
): FilterGroup<IngredientTagGroupKey>[] {
  return buildIngredientFilterGroups(data.tagSource, counts);
}

export function ingredientSelection(data: IngredientBrowseData, query: IngredientsQuery) {
  return normalizeIngredientSelection(data.tagSource, {
    ingredientCategories: query.ingredientCategories,
    ingredientColors: query.ingredientColors,
    ingredientQualities: query.ingredientQualities,
  });
}

export function queryIngredients(data: IngredientBrowseData, query: IngredientsQuery) {
  const matchesName = createNameMatcher(query.q);
  const selection: IngredientTagSelection = ingredientSelection(data, query);
  const active = Boolean(query.q.trim() || ingredientSelectedIds(selection).length);
  const searched = [...data.itemsById.values()].filter((item) => matchesName(item));
  const counts = ingredientTagCounts(data.tagSource, searched, selection);
  const matchesTags = ingredientTagMatcher(data.tagSource, selection);
  const items = searched.filter((item) => matchesTags(item.id));
  sortRecords(items, query.sort, { recipes: (item) => data.recipeCounts.get(item.id) ?? 0 });
  return { items, active, counts, selection };
}
