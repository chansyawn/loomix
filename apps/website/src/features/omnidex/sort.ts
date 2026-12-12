import type { SortingState } from "@tanstack/react-table";

export type ListSort = "original" | "name-asc" | "name-desc" | "rarity-asc" | "rarity-desc";

export function tableSorting(sort: ListSort): SortingState {
  return sort === "original"
    ? []
    : [{ id: sort.startsWith("name") ? "name" : "rarity", desc: sort.endsWith("desc") }];
}

export function listSort(sorting: SortingState): ListSort {
  const [sort] = sorting;
  return sort && (sort.id === "name" || sort.id === "rarity")
    ? `${sort.id}-${sort.desc ? "desc" : "asc"}`
    : "original";
}

export function recordTableSorting(sort: ListSort, onChange: (sort: ListSort) => void) {
  const value = tableSorting(sort);
  return {
    value,
    onChange: (update: SortingState | ((previous: SortingState) => SortingState)) =>
      onChange(listSort(typeof update === "function" ? update(value) : update)),
  };
}
