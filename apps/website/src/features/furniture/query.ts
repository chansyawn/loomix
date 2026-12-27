import { seasonFilter, seasonValues } from "@/features/seasons/filter";
import { sortRecords } from "@/features/wiki-pages/list-page/sort";
import { createFilterCounter } from "@/features/omnidex/filters/filter-counts";
import { m } from "@/paraglide/messages.js";
import {
  choiceOptions,
  filterValues,
  resolveFilterQuery,
  type FilterOption,
} from "@/features/omnidex/filters/filter-types";
import { createNameMatcher } from "@/features/name-search/matcher";
import type { FurnitureRow } from "./model";
import { indexMembership } from "@/features/omnidex/data/membership";
import type { FurnitureList } from "./data";
import { filterKeys, missing, ungrouped } from "./search";
import type { FilterKey, View, ViewQuery } from "./search";
import type { FilterGroup as ListFilterGroup } from "@/features/omnidex/filters/filter-panel";

import { rarityNames } from "@/features/omnidex/display/rarity";
export type FilterGroup = ListFilterGroup<FilterKey>;

function categoryOptions(data: FurnitureList) {
  const options = new Map<string, FilterOption>();
  const roots: FilterOption[] = [];
  for (const { classificationTags } of data.items) {
    for (const tag of classificationTags) {
      if (options.has(tag.value)) continue;
      const option: FilterOption = { ...tag };
      options.set(tag.value, option);
      const parent = classificationTags.find(
        (candidate) =>
          candidate.chipLabel && `${candidate.chipLabel} / ${tag.label}` === tag.chipLabel,
      );
      const parentOption = parent && options.get(parent.value);
      if (parentOption) (parentOption.children ??= []).push(option);
      else roots.push(option);
    }
  }
  return roots;
}

export function filterGroups(data: FurnitureList): FilterGroup[] {
  return [
    {
      key: "categories",
      label: m.category(),
      tree: true,
      selectionMode: "independent",
      options: categoryOptions(data),
    },
    {
      key: "rarities",
      label: m.rarity(),
      options: rarityNames
        .map((label, value) => ({ value: String(value), label: label() }))
        .concat(
          [...data.items, ...data.sets].some((row) => row.rarity === null)
            ? [{ value: missing, label: m.missing() }]
            : [],
        ),
    },
    {
      key: "sets",
      label: m.set(),
      options: data.sets
        .map((set) => ({ value: String(set.id), label: set.name }))
        .concat([{ value: ungrouped, label: m.without_set() }]),
    },
    {
      key: "colors",
      label: m.color(),
      options: choiceOptions(
        data.items.map((row) => row.colors),
        missing,
      ),
    },
    {
      key: "materialTagIds",
      label: m.material(),
      options: choiceOptions(
        data.items.map((row) => row.materialTags),
        missing,
      ),
    },
  ];
}

export function queryFurniture(data: FurnitureList, view: View, search: ViewQuery) {
  const memberships = indexMembership(data.sets, (set) => set.componentIds);
  const rows: FurnitureRow[] = view === "items" ? data.items : data.sets;
  const groups = filterGroups(data).filter((group) => view === "items" || group.key === "rarities");
  if (view === "items") groups.push(seasonFilter(rows));
  const query = resolveFilterQuery(groups, search);
  const matchesName = createNameMatcher(query.q);
  const counter = createFilterCounter<FilterKey>(query);
  const filtered = rows.filter((row) => {
    if (!matchesName(row)) return false;
    const rarities = [row.rarity === null ? missing : String(row.rarity)];
    if (!("classificationTags" in row)) return counter.matches({ rarities });
    const memberSets = memberships.get(row.id);
    return counter.matches({
      rarities,
      themeSeasons: seasonValues(row),
      categories: row.classificationTags.map((tag) => tag.value),
      sets: memberSets?.map((set) => String(set.id)) ?? [ungrouped],
      colors: filterValues(row.colors, missing),
      materialTagIds: filterValues(row.materialTags, missing),
    });
  });
  sortRecords(filtered, query.sort, {
    size: (row) => ("size" in row && row.size ? row.size.width * row.size.depth : null),
    areaLoad: (row) => ("areaLoad" in row ? row.areaLoad : null),
    members: (row) => ("componentIds" in row ? row.componentIds?.length : null),
  });
  return {
    query,
    rows: filtered,
    total: filtered.length,
    memberships,
    groups: counter.groups(groups, filterKeys),
  };
}
