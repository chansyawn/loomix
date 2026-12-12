import type { SortingState } from "@tanstack/react-table";

import { getLocale } from "@/paraglide/runtime.js";
import { m } from "@/paraglide/messages.js";
import { z } from "zod";

export const sortLabels = {
  name: m.name,
  rarity: m.rarity,
  category: m.category,
  members: m.label_about_members,
  harvestCount: m.label_harvest_count,
  recipes: m.related_dishes,
  strength: m.strength,
  difficulty: m.difficulty,
  size: m.footprint,
  minSize: () => `${m.size()} (${m.minimum()})`,
  maxSize: () => `${m.size()} (${m.maximum()})`,
};
type Field = keyof typeof sortLabels;
export type ListSort = "original" | `${Field}-${"asc" | "desc"}`;

export function defineSort(...fields: Field[]) {
  const keys: ListSort[] = ["original"];
  for (const field of fields) keys.push(`${field}-asc`, `${field}-desc`);
  return {
    schema: z.enum(keys).catch("original").default("original"),
    options: () =>
      Object.fromEntries(
        keys.map((key) => {
          if (key === "original") return [key, m.sort_original()];
          const [field, direction] = key.split("-");
          return [
            key,
            m.filter_chip({
              group: sortLabels[field as Field](),
              value: direction === "asc" ? m.ascending() : m.descending(),
            }),
          ];
        }),
      ),
  };
}
export function listControls<Query extends { q: string; sort: ListSort }>(
  query: Query,
  empty: () => Query,
  options: Record<string, string>,
  update: (patch: Query) => void,
) {
  const onChange = (sort: ListSort) => update({ ...query, sort });
  return {
    sort: { value: query.sort, options, onChange },
    sorting: recordTableSorting(query.sort, options, onChange),
    clear: () => update({ ...empty(), sort: query.sort }),
    clearFilters: () => update({ ...empty(), q: query.q, sort: query.sort }),
  };
}

export const recordSort = defineSort("name", "rarity");
export const collectionSort = defineSort("name", "rarity", "members");

type SortValue = string | number | null | undefined;
export function sortRecords<T extends { name: string; rarity?: number | null }>(
  rows: T[],
  sort: ListSort,
  fields: Partial<Record<Field, (row: T) => SortValue>> = {},
) {
  if (sort === "original") return rows;
  const [key, direction] = sort.split("-");
  const read =
    key === "name"
      ? (row: T) => row.name
      : key === "rarity"
        ? (row: T) => row.rarity
        : fields[key as Field];
  if (!read) return rows;
  const collator = new Intl.Collator(getLocale(), { numeric: true });
  return rows.sort((left, right) => {
    const first = read(left);
    const second = read(right);
    if (first == null) return second == null ? 0 : 1;
    if (second == null) return -1;
    const result =
      typeof first === "number" && typeof second === "number"
        ? first - second
        : collator.compare(String(first), String(second));
    return direction === "desc" ? -result : result;
  });
}

export function tableSorting(sort: ListSort): SortingState {
  return sort === "original" ? [] : [{ id: sort.split("-")[0], desc: sort.endsWith("desc") }];
}

export function listSort(sorting: SortingState): ListSort {
  const [sort] = sorting;
  return sort && Object.hasOwn(sortLabels, sort.id)
    ? `${sort.id as Field}-${sort.desc ? "desc" : "asc"}`
    : "original";
}

export function recordTableSorting(
  sort: ListSort,
  options: Record<string, string>,
  onChange: (sort: ListSort) => void,
) {
  const value = tableSorting(sort);
  return {
    value,
    canSort: (id: string) => Object.hasOwn(options, `${id}-asc`),
    onChange: (update: SortingState | ((previous: SortingState) => SortingState)) =>
      onChange(listSort(typeof update === "function" ? update(value) : update)),
  };
}
