import { createFilterCounter } from "@/features/omnidex/filters/filter-counts";
import { distinctSeasons, seasonValues } from "@/features/seasons/filter";
import { regionSeasonEnded } from "@/features/seasons/calendar";
import { createNameMatcher } from "@/features/name-search/matcher";
import { sortRecords } from "@/features/wiki-pages/list-page/sort";
import { isletTimes, type StarseaSearch } from "./search";
import { isletTime, resourceTagIds, spawnTime } from "./spawns";
import type { StarseaIslet, StarseaRegionSummary } from "./view";

function selection(value: string | number | null) {
  return value ? [String(value)] : [];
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

export function filterIslets(
  islets: StarseaIslet[],
  search: StarseaSearch,
  regions: StarseaRegionSummary[] = [],
  ended: ReadonlySet<number> = new Set(),
) {
  const match = createNameMatcher(search.q);
  const counter = createFilterCounter({
    region: selection(search.region),
    scope: selection(search.scope),
    resource: selection(search.resource),
    time: selection(search.time),
    themeSeasons: search.themeSeasons,
  });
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
      const exploration = islet.explorationRegions.includes(region.id);
      return [
        {
          ...region,
          neighbors: prioritize(region.neighbors, neighbor),
          matched,
          exploration,
          encounterEnded: !exploration && regionSeasonEnded(region, ended),
        },
      ];
    });
    // 同一星屿可以属于多个区域。各条件须命中同一条归属，每个选项按星屿去重。
    const matchesRegion = counter.forItem();
    const visible = regions.filter((region) =>
      matchesRegion({
        region: ["", String(region.id)],
        scope: ["", region.exploration ? "exploration" : "encounter"],
        time: ["", isletTime(islet.lockedHour)],
        resource: ["", ...(region.resources?.categories.map(({ id }) => String(id)) ?? [])],
        themeSeasons: seasonValues(region),
      }),
    );
    if (!visible.length) return [];
    return [
      {
        ...islet,
        regions: visible,
        themeSeasons: distinctSeasons(visible),
        specialties: prioritize(islet.specialties, specialty),
        creatures: prioritize(islet.creatures, creature),
        neighbors: uniqueById(visible.flatMap((region) => region.neighbors)),
        exploration: visible.some((region) => region.exploration),
        encounterEnded: visible.every((region) => region.encounterEnded),
        matched: visible[0]!.matched,
      },
    ];
  });
  // 区域命中单独列出。查找范围只统计同区、同类且时段匹配的探索星屿。
  const regional = search.q.trim()
    ? regions.flatMap((region) =>
        region.regionalCreatures.flatMap((item) => {
          if (!match(item)) return [];
          const activeTime = spawnTime(item.variant);
          const visible = counter.matches({
            region: ["", String(region.id)],
            scope: ["", "exploration"],
            time: activeTime ? ["", activeTime] : ["", ...isletTimes],
            resource: ["", String(item.category.id)],
            themeSeasons: seasonValues(region),
          });
          if (!visible) return [];
          const time = activeTime || search.time;
          const categoryIsletCount = islets.filter(
            (islet) =>
              (!time || isletTime(islet.lockedHour) === time) &&
              islet.regions.some(
                ({ id, resources }) =>
                  id === region.id &&
                  resources?.categories.some(({ id }) => id === item.category.id),
              ),
          ).length;
          return [{ item, region: { id: region.id, name: region.name }, categoryIsletCount, time }];
        }),
      )
    : [];
  return {
    rows: sortRecords(rows, search.sort),
    regional,
    counts: counter.countsFor("region"),
    scopes: counter.countsFor("scope"),
    seasonCounts: counter.countsFor("themeSeasons"),
    resources,
    resourceCounts: counter.countsFor("resource"),
    timeCounts: counter.countsFor("time"),
  };
}

export type RegionalResult = ReturnType<typeof filterIslets>["regional"][number];
export type IsletResult = ReturnType<typeof filterIslets>["rows"][number];

export function groupIslets(regions: StarseaRegionSummary[], rows: IsletResult[]) {
  return regions.flatMap((region) => {
    const local = rows.flatMap((row) => {
      const membership = row.regions.find(({ id }) => id === region.id);
      if (!membership) return [];
      const { neighbors, exploration, encounterEnded, matched } = membership;
      return [
        {
          ...row,
          regions: [membership],
          themeSeasons: membership.themeSeasons ?? [],
          neighbors,
          exploration,
          encounterEnded,
          matched,
        },
      ];
    });
    if (!local.length) return [];
    local.sort((first, second) => Number(second.exploration) - Number(first.exploration));
    return [{ region, rows: local }];
  });
}

export type IsletGroup = ReturnType<typeof groupIslets>[number];

export function resolveMapPosition(rows: IsletResult[], search: StarseaSearch) {
  const next = { ...search };
  if (next.mapRegion && !rows.some((row) => row.regions.some(({ id }) => id === next.mapRegion)))
    delete next.mapRegion;
  const region = next.region ?? next.mapRegion;
  if (
    next.islet &&
    !rows.some(
      (row) =>
        row.id === next.islet && (!region || row.regions.some((entry) => entry.id === region)),
    )
  )
    delete next.islet;
  return next;
}

export function mapSelection(groups: IsletGroup[], search: StarseaSearch) {
  const requested = search.region ?? search.mapRegion;
  const target = groups.find(({ region }) => region.id === requested);
  const containing = groups.find(({ rows }) => rows.some(({ id }) => id === search.islet));
  const group = target ?? containing ?? groups[0];
  if (!group) return null;
  const selected = group.rows.find(({ id }) => id === search.islet) ?? group.rows[0]!;
  return { group, selected };
}
