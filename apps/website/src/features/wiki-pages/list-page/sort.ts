import type { SortingState } from "@tanstack/react-table";

import { getLocale } from "@/paraglide/runtime.js";
import { m } from "@/paraglide/messages.js";
import { z } from "zod";

export const sortLabels = {
  price: m.sell_price,
  basePrice: m.base_sell_price,
  points: m.fertilizer_points,
  name: m.name,
  rarity: m.rarity,
  kind: m.type,
  members: m.label_about_members,
  harvestCount: m.label_harvest_count,
  recipes: m.related_dishes,
  strength: m.strength,
  difficulty: m.difficulty,
  size: m.footprint,
  areaLoad: m.area_load,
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
    options: () => ({
      original: m.sort_original(),
      ...Object.fromEntries(fields.map((field) => [field, sortLabels[field]()])),
    }),
  };
}
export function listControls<Query extends { q: string; sort: ListSort }>(
  query: Query,
  empty: () => Query,
  options: Record<string, string>,
  update: (patch: Query) => void,
) {
  const onChange = (sort: ListSort) => update({ ...query, sort });
  const reset = (q: string) =>
    update({ ...empty(), q, sort: query.sort, ...("layout" in query && { layout: query.layout }) });
  return {
    sort: { value: query.sort, options, onChange },
    sorting: recordTableSorting(query.sort, options, onChange),
    clear: () => reset(""),
    clearFilters: () => reset(query.q),
  };
}

export const nameSort = defineSort("name");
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
  return sortBy(rows, read, direction === "desc");
}

export function sortBy<Row>(rows: Row[], read: (row: Row) => SortValue, descending: boolean) {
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
    return descending ? -result : result;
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

export function tableSortState(sort: ListSort, options: Record<string, string>) {
  return {
    sort,
    value: tableSorting(sort),
    sortLabel: (id: string) =>
      id !== "original" && Object.hasOwn(options, id) ? options[id] : undefined,
  };
}

export function recordTableSorting(
  sort: ListSort,
  options: Record<string, string>,
  onChange: (sort: ListSort) => void,
) {
  const state = tableSortState(sort, options);
  return {
    ...state,
    onChange: (update: SortingState | ((previous: SortingState) => SortingState)) =>
      onChange(listSort(typeof update === "function" ? update(state.value) : update)),
  };
}
