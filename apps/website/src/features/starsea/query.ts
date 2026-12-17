import { createNameMatcher } from "@/features/name-search/matcher";
import { sortRecords } from "@/features/wiki-pages/list-page/sort";
import type { StarseaSearch } from "./search";
import type { StarseaIslet, StarseaList, StarseaRegionSummary } from "./view";

function increment(counts: Map<string, number>, value: string) {
  counts.set(value, (counts.get(value) ?? 0) + 1);
}

function uniqueById<Entry extends { id: number }>(entries: Entry[]) {
  return [...new Map(entries.map((entry) => [entry.id, entry])).values()];
}

export type RegionSection = "neighbors" | "specialties" | "creatures";

export function regionContents(data: StarseaList, region?: StarseaRegionSummary) {
  const islets = data.islets.filter(
    (islet) => !region || islet.regions.some(({ id }) => id === region.id),
  );
  const adjacent = new Set(region?.map?.gates.map((gate) => gate.targetRegionId));
  return {
    adjacent: data.regions.filter(({ id }) => adjacent.has(id)),
    neighbors: uniqueById((region ? [region] : data.regions).flatMap((entry) => entry.neighbors)),
    specialties: uniqueById(islets.flatMap((islet) => islet.specialties)),
    creatures: uniqueById(islets.flatMap((islet) => islet.creatures)),
    relatedIslets(section: RegionSection, id: number) {
      return islets.filter((islet) =>
        section === "neighbors"
          ? islet.regions.some(
              (entry) =>
                (!region || entry.id === region.id) &&
                entry.neighbors.some((neighbor) => neighbor.id === id),
            )
          : islet[section].some((item) => item.id === id),
      );
    },
  };
}

export function filterIslets(islets: StarseaIslet[], search: StarseaSearch) {
  const match = createNameMatcher(search.q);
  const counts = new Map<string, number>();
  const scopes = new Map<string, number>();
  const rows = islets.flatMap((islet) => {
    if (!match(islet.name)) return [];
    const scope = (id: number) =>
      islet.explorationRegions.includes(id) ? "exploration" : "encounter";
    const inScope = ({ id }: { id: number }) => !search.scope || scope(id) === search.scope;
    const available = islet.regions.filter(inScope);
    if (available.length) increment(counts, "");
    for (const region of available) increment(counts, String(region.id));
    const local = islet.regions.filter((region) => !search.region || region.id === search.region);
    if (local.length) increment(scopes, "");
    for (const value of new Set(local.map((region) => scope(region.id)))) increment(scopes, value);
    const regions = local.filter(inScope);
    if (!regions.length) return [];
    const neighbors = uniqueById(regions.flatMap((region) => region.neighbors));
    const exploration = regions.some(({ id }) => scope(id) === "exploration");
    return [{ ...islet, regions, neighbors, exploration }];
  });
  return { rows: sortRecords(rows, search.sort), counts, scopes };
}

export type IsletResult = ReturnType<typeof filterIslets>["rows"][number];
