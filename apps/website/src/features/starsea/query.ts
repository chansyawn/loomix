import { createNameMatcher } from "@/features/name-search/matcher";
import { sortRecords } from "@/features/wiki-pages/list-page/sort";
import type { StarseaSearch } from "./search";
import { resourceTagIds } from "./spawns";
import type { StarseaIslet, StarseaRegionSummary } from "./view";

function increment(counts: Map<string, number>, value: string) {
  counts.set(value, (counts.get(value) ?? 0) + 1);
}

function uniqueById<Entry extends { id: number }>(entries: Entry[]) {
  return [...new Map(entries.map((entry) => [entry.id, entry])).values()];
}

function prioritize<Entry>(entries: Entry[], hit: Entry | undefined) {
  if (!hit || hit === entries[0]) return entries;
  return [hit, ...entries.filter((entry) => entry !== hit)];
}

function relationMatch(
  kind: "specialties" | "creatures" | "neighbors",
  entry: { id: number; name: string } | undefined,
) {
  return entry && { kind, id: entry.id, name: entry.name };
}

export function filterIslets(islets: StarseaIslet[], search: StarseaSearch) {
  const match = createNameMatcher(search.q);
  const counts = new Map<string, number>();
  const scopes = new Map<string, number>();
  const resourceCounts = new Map<string, number>();
  const resources = uniqueById(
    islets.flatMap(({ regions }) =>
      regions.flatMap(({ resources }) => resources?.categories ?? []),
    ),
  ).sort((a, b) => resourceTagIds.indexOf(a.id) - resourceTagIds.indexOf(b.id));
  const rows = islets.flatMap((islet) => {
    const byName = match(islet.name);
    const specialty = byName ? undefined : islet.specialties.find(match);
    const creature = byName ? undefined : islet.creatures.find(match);
    const itemHit = relationMatch("specialties", specialty) ?? relationMatch("creatures", creature);
    const regions = islet.regions.flatMap((region) => {
      const neighbor = byName ? undefined : region.neighbors.find(match);
      const matched = itemHit ?? relationMatch("neighbors", neighbor);
      if (!byName && !matched) return [];
      return [
        {
          ...region,
          neighbors: prioritize(region.neighbors, neighbor),
          matched,
          exploration: islet.explorationRegions.includes(region.id),
        },
      ];
    });
    const scope = (region: (typeof regions)[number]) =>
      region.exploration ? "exploration" : "encounter";
    const inScope = (region: (typeof regions)[number]) =>
      !search.scope || scope(region) === search.scope;
    const hasResource = (region: (typeof regions)[number]) =>
      !search.resource || region.resources?.categories.some(({ id }) => id === search.resource);
    const local = regions.filter((region) => !search.region || region.id === search.region);
    const scoped = local.filter(inScope);
    if (scoped.length) increment(resourceCounts, "");
    const categories = new Set(
      scoped.flatMap(({ resources }) => resources?.categories.map(({ id }) => id) ?? []),
    );
    for (const id of categories) increment(resourceCounts, String(id));
    const available = regions.filter(inScope).filter(hasResource);
    if (available.length) increment(counts, "");
    for (const region of available) increment(counts, String(region.id));
    const matching = local.filter(hasResource);
    if (matching.length) increment(scopes, "");
    for (const value of new Set(matching.map(scope))) increment(scopes, value);
    const visible = scoped.filter(hasResource);
    if (!visible.length) return [];
    return [
      {
        ...islet,
        regions: visible,
        specialties: prioritize(islet.specialties, specialty),
        creatures: prioritize(islet.creatures, creature),
        neighbors: uniqueById(visible.flatMap((region) => region.neighbors)),
        exploration: visible.some((region) => region.exploration),
        matched: visible[0]!.matched,
      },
    ];
  });
  return { rows: sortRecords(rows, search.sort), counts, scopes, resources, resourceCounts };
}

export type IsletResult = ReturnType<typeof filterIslets>["rows"][number];

export function groupIslets(regions: StarseaRegionSummary[], rows: IsletResult[]) {
  return regions.flatMap((region) => {
    const local = rows.flatMap((row) => {
      const membership = row.regions.find(({ id }) => id === region.id);
      if (!membership) return [];
      const { neighbors, exploration, matched } = membership;
      return [{ ...row, regions: [membership], neighbors, exploration, matched }];
    });
    if (!local.length) return [];
    local.sort((first, second) => Number(second.exploration) - Number(first.exploration));
    return [{ region, rows: local }];
  });
}

export type IsletGroup = ReturnType<typeof groupIslets>[number];

export function mapSelection(groups: IsletGroup[], search: StarseaSearch) {
  const requested = search.region ?? search.mapRegion;
  const target = groups.find(({ region }) => region.id === requested);
  const containing = groups.find(({ rows }) => rows.some(({ id }) => id === search.islet));
  const group = target ?? containing ?? groups[0];
  if (!group) return null;
  const selected = group.rows.find(({ id }) => id === search.islet) ?? group.rows[0]!;
  return { group, selected };
}
