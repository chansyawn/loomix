import { facetOptions, matchesFacet } from "../data/tag-facets";
import { localizedLabel } from "@/features/localization/display-label";
import { getLocale } from "@/paraglide/runtime.js";
import { m } from "@/paraglide/messages.js";
import { filterValues } from "../filter-types";
import { createNameMatcher } from "@/features/name-search/matcher";
import type { FurnitureItem, FurnitureSet } from "./model.ts";
import { indexMembership } from "../data/membership";
import type { FurnitureData } from "./data";
import { missing, ungrouped } from "./search";
import type { FilterKey, View, ViewQuery } from "./search";
import type { FilterGroup as ListFilterGroup } from "@/features/omnidex/filter-panel";

import { qualityNames } from "@/features/omnidex/quality";
export type Option = { value: string; label: string };
export type FilterGroup = ListFilterGroup<FilterKey>;

function options(values: (string | null)[], labels?: Readonly<Record<string, string>>): Option[] {
  const locale = getLocale();
  return [...new Set(values.map((value) => value ?? missing))]
    .sort((a, b) =>
      a === missing
        ? 1
        : b === missing
          ? -1
          : (labels?.[a] ?? a).localeCompare(labels?.[b] ?? b, locale),
    )
    .map((value) => ({
      value,
      label: value === missing ? m.missing() : (labels?.[value] ?? value),
    }));
}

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
      options: typeOptions(data),
    },
    {
      key: "qualities",
      label: m.quality(),
      options: qualityNames
        .map((label, value) => ({ value: String(value), label: localizedLabel(label) }))
        .concat(
          [...data.items, ...data.sets].some((row) => row.quality === null)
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
      options: options(data.items.flatMap((row) => filterValues(row.colors, missing))),
    },
    {
      key: "materials",
      label: m.material(),
      options: options(data.items.flatMap((row) => filterValues(row.materials, missing))),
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
      !matches(query.qualities, [row.quality === null ? missing : String(row.quality)])
    )
      return false;
    if (!("classificationTags" in row)) return true;
    const memberSets = memberships.get(row.id);
    return (
      matchesFacet(query.categories, categoryOptions, row.classificationTags) &&
      matches(types, row.furnitureType ? [String(row.furnitureType.id)] : []) &&
      matches(query.sets, memberSets?.map((set) => String(set.id)) ?? [ungrouped]) &&
      matches(query.colors, filterValues(row.colors, missing)) &&
      matches(query.materials, filterValues(row.materials, missing))
    );
  });
  if (query.sort !== "original")
    filtered.sort((a, b) => {
      const direction = query.sort.endsWith("desc") ? -1 : 1;
      if (query.sort.startsWith("name"))
        return direction * a.name.localeCompare(b.name, getLocale());
      if (a.quality === null) return b.quality === null ? 0 : 1;
      if (b.quality === null) return -1;
      return direction * (a.quality - b.quality);
    });
  return {
    rows: filtered,
    total: filtered.length,
    memberships,
  };
}
