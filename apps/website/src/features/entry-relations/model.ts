import { createNameMatcher } from "@/features/name-search/matcher";

export const relationSearchThreshold = 20;

export function filterRelations<Entry>(
  entries: readonly Entry[],
  keyword: string,
  name: (entry: Entry) => string,
) {
  if (!keyword.trim()) return entries;
  const matches = createNameMatcher(keyword);
  return entries.filter((entry) => matches(name(entry)));
}
