import { facetOptions } from "@/features/omnidex/data/tag-facets";
import { acceptedValues, createFilterCounter } from "@/features/omnidex/filter-counts";
import { getLocale } from "@/paraglide/runtime.js";
import { m } from "@/paraglide/messages.js";
import { choiceOptions, filterValues } from "@/features/omnidex/filter-types";
import { createNameMatcher } from "@/features/name-search/matcher";
import type { FurnitureRow } from "./model";
import { indexMembership } from "@/features/omnidex/data/membership";
import type { FurnitureList } from "./data";
import { missing, ungrouped } from "./search";
import type { FilterKey, View, ViewQuery } from "./search";
import type { FilterGroup as ListFilterGroup } from "@/features/omnidex/filter-panel";

import { rarityNames } from "@/features/omnidex/rarity";
export type Option = { value: string; label: string };
export type FilterGroup = ListFilterGroup<FilterKey>;

function typeOptions(data: FurnitureList) {
  return facetOptions(
    data.items.flatMap(({ furnitureType }) =>
      furnitureType?.label && (data.publicTypeIds?.includes(furnitureType.id) ?? true)
        ? [{ value: String(furnitureType.id), label: furnitureType.label }]
        : [],
    ),
  );
}

export function filterGroups(data: FurnitureList): FilterGroup[] {
  return [
    {
      key: "categories",
      label: m.category(),
      options: facetOptions(data.items.flatMap((row) => row.classificationTags)),
    },
    {
      key: "types",
      label: m.type(),
      options: typeOptions(data),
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

export function queryFurniture(data: FurnitureList, view: View, query: ViewQuery) {
  const memberships = indexMembership(data.sets, (set) => set.componentIds);
  const matchesName = createNameMatcher(query.q);
  const rows: FurnitureRow[] = view === "items" ? data.items : data.sets;
  const groups = filterGroups(data).filter((group) => view === "items" || group.key === "rarities");
  const counter = createFilterCounter<FilterKey>({
    ...query,
    categories: acceptedValues(
      query.categories,
      groups.find((group) => group.key === "categories")?.options ?? [],
    ),
    types: acceptedValues(
      query.types,
      groups.find((group) => group.key === "types")?.options ?? [],
    ),
  });
  const filtered = rows.filter((row) => {
    if (!matchesName(row.name)) return false;
    const rarities = [row.rarity === null ? missing : String(row.rarity)];
    if (!("classificationTags" in row)) return counter.matches({ rarities });
    const memberSets = memberships.get(row.id);
    return counter.matches({
      rarities,
      categories: row.classificationTags.map((tag) => tag.value),
      types: row.furnitureType ? [String(row.furnitureType.id)] : [],
      sets: memberSets?.map((set) => String(set.id)) ?? [ungrouped],
      colors: filterValues(row.colors, missing),
      materialTagIds: filterValues(row.materialTags, missing),
    });
  });
  if (query.sort !== "original")
    filtered.sort((a, b) => {
      const direction = query.sort.endsWith("desc") ? -1 : 1;
      if (query.sort.startsWith("name"))
        return direction * a.name.localeCompare(b.name, getLocale());
      if (a.rarity === null) return b.rarity === null ? 0 : 1;
      if (b.rarity === null) return -1;
      return direction * (a.rarity - b.rarity);
    });
  return {
    rows: filtered,
    total: filtered.length,
    memberships,
    groups: counter.groups(groups),
  };
}
