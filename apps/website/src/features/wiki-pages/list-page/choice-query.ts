import { sortRecords, type ListSort } from "./sort";
import { createNameMatcher } from "@/features/name-search/matcher";

export function queryChoices<Row extends { name: string }>(
  entries: readonly Row[],
  search: { q: string; sort?: ListSort },
  selected: string,
  valuesFor: (row: Row) => string[],
) {
  const matchesName = createNameMatcher(search.q);
  const counts = new Map<string, number>();
  const rows = entries.filter((row) => {
    if (!matchesName(row)) return false;
    const values = new Set(valuesFor(row));
    values.add("");
    for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
    return values.has(selected);
  });
  return { rows: sortRecords(rows, search.sort ?? "original"), counts };
}
