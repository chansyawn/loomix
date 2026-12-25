import { m } from "@/paraglide/messages.js";
import { createNameMatcher } from "@/features/name-search/matcher";
import { seasonFilter, seasonValues } from "@/features/seasons/filter";
import type { OmnidexSearch } from "../browse/search";
import { collectionLabels } from "../collection-labels";
import { createFilterCounter } from "../filters/filter-counts";
import { resolveFilterQuery, type FilterGroup } from "../filters/filter-types";
import type { CollectionRewards } from "./data";
import { rewardCategoryLabels } from "./labels";

type FilterKey = "memberKinds" | "themeSeasons" | "categories";

export function queryRewards(data: CollectionRewards, search: OmnidexSearch) {
  const collectionView = search.scope === "collections";
  const groups: FilterGroup<FilterKey>[] = collectionView
    ? [
        {
          key: "memberKinds",
          label: m.type(),
          options: Array.from(new Set(data.collections.map((row) => row.memberKind)), (value) => ({
            value,
            label: collectionLabels[value].name,
          })),
        },
        seasonFilter(data.collections),
      ]
    : [
        {
          key: "categories",
          label: m.category(),
          options: Array.from(new Set(data.categories.map((row) => row.category)), (value) => ({
            value,
            label: rewardCategoryLabels[value](),
          })),
        },
      ];
  const query = resolveFilterQuery(groups, search);
  const counter = createFilterCounter<FilterKey>(query);
  const matches = createNameMatcher(query.q);
  const collections = collectionView
    ? data.collections.filter(
        (row) =>
          (matches(row) ||
            row.members.some(matches) ||
            row.rewards.some(({ item }) => matches(item))) &&
          counter.matches({ memberKinds: [row.memberKind], themeSeasons: seasonValues(row) }),
      )
    : [];
  const categories = collectionView
    ? []
    : data.categories.filter(
        (row) =>
          (matches(rewardCategoryLabels[row.category]()) ||
            matches(String(row.threshold)) ||
            row.rewards.some(({ item }) => matches(item))) &&
          counter.matches({ categories: [row.category] }),
      );
  return {
    query,
    groups: counter.groups(groups),
    collections,
    categories,
    total: collections.length + categories.length,
  };
}
