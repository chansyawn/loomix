import { createNameMatcher } from "@/features/name-search/matcher";
import { sortRecords } from "@/features/wiki-pages/list-page/sort";
import type { StarseaSearch } from "./search";
import type { StarseaIslet } from "./view";

function increment(counts: Map<string, number>, value: string) {
  counts.set(value, (counts.get(value) ?? 0) + 1);
}

export function filterIslets(islets: StarseaIslet[], search: StarseaSearch) {
  const match = createNameMatcher(search.q);
  const counts = new Map<string, number>();
  const categories = new Map<string, number>();
  const scopes = new Map<string, number>();
  const rows = islets.flatMap((islet) => {
    const matches = search.q.trim() ? islet.items.filter(match) : [];
    if (!matches.length && !match(islet)) return [];
    const categoryMatches = !search.category || search.category === islet.category;
    const regions = islet.regions.filter((region) => !search.region || region.id === search.region);
    const scope = (id: number) =>
      islet.explorationRegions.includes(id) ? "exploration" : "encounter";
    const inScope = ({ id }: { id: number }) => !search.scope || scope(id) === search.scope;
    if (categoryMatches) {
      const available = islet.regions.filter(inScope);
      if (available.length) increment(counts, "");
      for (const region of available) increment(counts, String(region.id));
      if (regions.length) increment(scopes, "");
      for (const value of new Set(regions.map((region) => scope(region.id))))
        increment(scopes, value);
    }
    if (!regions.some(inScope)) return [];
    increment(categories, "");
    increment(categories, String(islet.category));
    return categoryMatches ? [{ ...islet, matches }] : [];
  });
  return { rows: sortRecords(rows, search.sort), counts, categories, scopes };
}

export type IsletResult = ReturnType<typeof filterIslets>["rows"][number];
