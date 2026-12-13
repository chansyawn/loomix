import { createNameMatcher } from "@/features/name-search/matcher";

export const relationSearchThreshold = 20;

export function filterRelations<
  Entry extends
    | { aliases?: readonly string[]; name: string }
    | { aliases?: readonly string[]; label: string },
>(entries: readonly Entry[], keyword: string) {
  if (!keyword.trim()) return entries;
  const matches = createNameMatcher(keyword);
  return entries.filter((entry) =>
    matches("name" in entry ? entry : { name: entry.label, aliases: entry.aliases }),
  );
}
