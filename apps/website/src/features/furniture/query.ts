import { facetOptions, matchesFacet } from "@/features/omnidex/data/tag-facets";
import { getLocale } from "@/paraglide/runtime.js";
import { m } from "@/paraglide/messages.js";
import { choiceOptions, filterValues, withOptionIcons } from "@/features/omnidex/filter-types";
import { createNameMatcher } from "@/features/name-search/matcher";
import type { FurnitureItem, FurnitureSet } from "./model.ts";
import { indexMembership } from "@/features/omnidex/data/membership";
import type { FurnitureData } from "./data";
import { missing, ungrouped } from "./search";
import type { FilterKey, View, ViewQuery } from "./search";
import type { FilterGroup as ListFilterGroup } from "@/features/omnidex/filter-panel";

import { rarityNames } from "@/features/omnidex/rarity";
export type Option = { value: string; label: string };
export type FilterGroup = ListFilterGroup<FilterKey>;

function typeOptions(data: FurnitureData) {
  return facetOptions(
    data.items.flatMap(({ furnitureType }) =>
      furnitureType?.label && (data.publicTypeIds?.includes(furnitureType.id) ?? true)
        ? [{ value: String(furnitureType.id), label: furnitureType.label }]
        : [],
    ),
  );
}

export function filterGroups(data: FurnitureData): FilterGroup[] {
  return [
    {
      key: "categories",
      label: m.category(),
      options: facetOptions(data.items.flatMap((row) => row.classificationTags)),
    },
    {
      key: "types",
      label: m.type(),
      options: withOptionIcons(typeOptions(data), data.typeIcons),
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

function matches(selected: string[], values: string[]): boolean {
  return selected.length === 0 || selected.some((value) => values.includes(value));
}

export function queryFurniture(data: FurnitureData, view: View, query: ViewQuery) {
  const memberships = indexMembership(data.sets, (set) => set.componentIds);
  const matchesName = createNameMatcher(query.q);
  const rows: (FurnitureItem | FurnitureSet)[] = view === "items" ? data.items : data.sets;
  const categoryOptions = facetOptions(data.items.flatMap((row) => row.classificationTags));
  const types = query.types.filter((value) =>
    typeOptions(data).some((option) => option.value === value),
  );
  const filtered = rows.filter((row) => {
    if (
      !matchesName(row.name) ||
      !matches(query.rarities, [row.rarity === null ? missing : String(row.rarity)])
    )
      return false;
    if (!("classificationTags" in row)) return true;
    const memberSets = memberships.get(row.id);
    return (
      matchesFacet(query.categories, categoryOptions, row.classificationTags) &&
      matches(types, row.furnitureType ? [String(row.furnitureType.id)] : []) &&
      matches(query.sets, memberSets?.map((set) => String(set.id)) ?? [ungrouped]) &&
      matches(query.colors, filterValues(row.colors, missing)) &&
      matches(query.materialTagIds, filterValues(row.materialTags, missing))
    );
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
  };
}
