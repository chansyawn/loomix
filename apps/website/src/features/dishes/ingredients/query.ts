import { sortRecords } from "@/features/wiki-pages/list-page/sort";
import { createNameMatcher } from "@/features/name-search/matcher";
import { createFilterCounter } from "@/features/omnidex/filters/filter-counts";
import { resolveFilterQuery } from "@/features/omnidex/filters/filter-types";
import { seasonFilter, seasonValues } from "@/features/seasons/filter";
import type { IngredientBrowseData } from "./model";
import type { IngredientsQuery } from "./search";
import {
  ingredientFilterGroups,
  ingredientSelectedIds,
  ingredientTagCounts,
  ingredientTagMatcher,
  normalizeIngredientSelection,
} from "./tag-filter";

export function queryIngredients(data: IngredientBrowseData, search: IngredientsQuery) {
  const rows = [...data.itemsById.values()];
  const seasons = seasonFilter(rows);
  const { themeSeasons } = resolveFilterQuery([seasons], search);
  const selection = normalizeIngredientSelection(data.tagSource, search);
  const query = { q: search.q, sort: search.sort, themeSeasons, ...selection };
  const matchesName = createNameMatcher(query.q);
  const active = Boolean(
    query.q.trim() || themeSeasons.length || ingredientSelectedIds(selection).length,
  );
  const matchesTags = ingredientTagMatcher(data.tagSource, selection);
  const counter = createFilterCounter<"themeSeasons">(query);
  const inSeason = rows.filter(
    (item) =>
      matchesName(item) &&
      counter.matches({ themeSeasons: seasonValues(item) }, matchesTags(item.id)),
  );
  const counts = ingredientTagCounts(data.tagSource, inSeason, selection);
  const groups = [...ingredientFilterGroups(data.tagSource, counts), ...counter.groups([seasons])];
  const items = inSeason.filter((item) => matchesTags(item.id));
  sortRecords(items, query.sort, { recipes: (item) => data.recipeCounts.get(item.id) ?? 0 });
  return { items, active, query, groups };
}
