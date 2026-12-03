import type { SortingState } from "@tanstack/react-table";

const sortFields = ["name", "quality", "members", "harvest-count", "recipes"] as const;
type SortField = (typeof sortFields)[number];
export type ListSort = "original" | `${SortField}-${"asc" | "desc"}`;

export const catalogRecordSortOptions = {
  original: "默认顺序",
  "name-asc": "名称：升序",
  "name-desc": "名称：降序",
  "quality-asc": "品阶：从低到高",
  "quality-desc": "品阶：从高到低",
};

export const memberSortOptions = {
  "members-asc": "成员数量：从少到多",
  "members-desc": "成员数量：从多到少",
};

export const harvestSortOptions = {
  "harvest-count-asc": "收获茬数：从少到多",
  "harvest-count-desc": "收获茬数：从多到少",
};

function sortField(sort: ListSort) {
  return sort === "original" ? undefined : sort.slice(0, sort.lastIndexOf("-"));
}

export function listSortOptions<Sort extends ListSort>(
  options: Partial<Record<Sort, string>>,
  columns: readonly { id: string; sortable?: boolean }[],
) {
  const available = (sort: Sort) => {
    const field = sortField(sort);
    return !field || columns.some((column) => column.id === field && column.sortable);
  };
  return Object.fromEntries(
    (Object.keys(options) as Sort[]).filter(available).map((sort) => [sort, options[sort]]),
  ) as Partial<Record<Sort, string>>;
}

export function listSortSelection<Sort extends ListSort>(
  value: Sort,
  candidates: Partial<Record<Sort, string>>,
  columns: readonly { id: string; sortable?: boolean }[],
) {
  const options = listSortOptions(candidates, columns);
  return { value: options[value] ? value : ("original" as const), options };
}

export function compareListCount(
  left: number | null | undefined,
  right: number | null | undefined,
  direction: number,
) {
  if (left == null) return right == null ? 0 : 1;
  if (right == null) return -1;
  return direction * (left - right);
}

export function tableSorting(sort: ListSort): SortingState {
  const field = sortField(sort);
  return field ? [{ id: field, desc: sort.endsWith("desc") }] : [];
}

export function listSort(sorting: SortingState): ListSort {
  const [sort] = sorting;
  const field = sortFields.find((value) => value === sort?.id);
  return field && sort ? `${field}-${sort.desc ? "desc" : "asc"}` : "original";
}

export function recordTableSorting<Sort extends ListSort>(
  sort: Sort,
  onChange: (sort: Sort) => void,
  options?: Partial<Record<Sort, string>>,
) {
  const value = tableSorting(sort);
  return {
    value,
    onChange: (update: SortingState | ((previous: SortingState) => SortingState)) => {
      const next = listSort(typeof update === "function" ? update(value) : update) as Sort;
      if (!options || options[next]) onChange(next);
    },
  };
}
