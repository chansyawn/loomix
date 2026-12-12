import { getLocale } from "@/paraglide/runtime.js";
import { createNameMatcher } from "@/features/name-search/matcher";
import type { FilterGroup } from "@/features/omnidex/filter-panel";
import type { IngredientBrowseData, IngredientListRow } from "./model";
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
  const searched = [...data.itemsById.values()].filter((item) => matchesName(item.name));
  const counts = ingredientTagCounts(data.tagSource, searched, selection);
  const matchesTags = ingredientTagMatcher(data.tagSource, selection);
  const items = searched.filter((item) => matchesTags(item.id));
  sortRecords(items, query.sort, (item) => data.recipeCounts.get(item.id) ?? 0);
  return { items, active, counts };
}

function sortRecords<T extends Pick<IngredientListRow, "id" | "name">>(
  records: T[],
  sort: IngredientsQuery["sort"],
  recipeCount: (record: T) => number,
): void {
  if (sort === "original") return;
  records.sort((a, b) =>
    sort === "recipes-desc"
      ? recipeCount(b) - recipeCount(a) || a.name.localeCompare(b.name, getLocale())
      : (sort === "name-desc" ? -1 : 1) * a.name.localeCompare(b.name, getLocale()),
  );
}
