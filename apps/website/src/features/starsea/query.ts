import { createNameMatcher } from "@/features/name-search/matcher";
import { sortRecords } from "@/features/wiki-pages/list-page/sort";
import type { StarseaSearch } from "./search";
import type { StarseaIslet } from "./view";

function increment(counts: Map<string, number>, value: string) {
  counts.set(value, (counts.get(value) ?? 0) + 1);
}

function uniqueById<Entry extends { id: number }>(entries: Entry[]) {
  return [...new Map(entries.map((entry) => [entry.id, entry])).values()];
}

export function filterIslets(islets: StarseaIslet[], search: StarseaSearch) {
  const match = createNameMatcher(search.q);
  const searching = Boolean(search.q.trim());
  const counts = new Map<string, number>();
  const scopes = new Map<string, number>();
  const rows = islets.flatMap((islet) => {
    const items = searching
      ? uniqueById([...islet.specialties, ...islet.creatures].filter(match))
      : [];
    const matchesIsland = !searching || items.length > 0 || match(islet);
    const matching = islet.regions.filter(
      (region) => matchesIsland || region.neighbors.some(match),
    );
    const scope = (id: number) =>
      islet.explorationRegions.includes(id) ? "exploration" : "encounter";
    const inScope = ({ id }: { id: number }) => !search.scope || scope(id) === search.scope;
    const available = matching.filter(inScope);
    if (available.length) increment(counts, "");
    for (const region of available) increment(counts, String(region.id));
    const local = matching.filter((region) => !search.region || region.id === search.region);
    if (local.length) increment(scopes, "");
    for (const value of new Set(local.map((region) => scope(region.id)))) increment(scopes, value);
    const regions = local.filter(inScope);
    if (!regions.length) return [];
    const neighbors = uniqueById(regions.flatMap((region) => region.neighbors));
    const matches = searching ? [...items, ...neighbors.filter(match)] : [];
    const exploration = regions.some(({ id }) => scope(id) === "exploration");
    return [{ ...islet, regions, neighbors, matches, exploration }];
  });
  return { rows: sortRecords(rows, search.sort), counts, scopes };
}

export type IsletResult = ReturnType<typeof filterIslets>["rows"][number];
