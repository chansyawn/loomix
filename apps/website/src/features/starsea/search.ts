import { idList } from "@/features/omnidex/filters/search-fields";
import { resolveFilterQuery } from "@/features/omnidex/filters/filter-types";
import { seasonFilter } from "@/features/seasons/filter";
import type { SeasonTagged } from "@/features/seasons/relations";
import { layoutSchema } from "@/features/wiki-pages/list-page/layout";
import { nameSort } from "@/features/wiki-pages/list-page/sort";
import { filterId, searchTerm } from "@/features/wiki-pages/list-page/search";
import { z } from "zod";
import { stripSearchParams } from "@tanstack/react-router";

export const isletTimes = ["day", "night"] as const;
const positionId = z.int().positive().optional().catch(undefined);

export const starseaSearchSchema = z.object({
  layout: z
    .enum([...layoutSchema.options, "map"])
    .catch("map")
    .default("map"),
  q: searchTerm,
  sort: nameSort.schema,
  region: filterId,
  themeSeasons: idList,
  resource: filterId,
  time: z
    .enum(["", ...isletTimes])
    .catch("")
    .default(""),
  mapRegion: positionId,
  islet: positionId,
  scope: z.enum(["", "exploration", "encounter"]).catch("").default(""),
});

export type StarseaSearch = z.output<typeof starseaSearchSchema>;
export const starseaSearchDefaults = starseaSearchSchema.parse({});
export const starseaSearchMiddleware = stripSearchParams<StarseaSearch>(starseaSearchDefaults);

export function starseaFilterCount({ region, scope, resource, time, themeSeasons }: StarseaSearch) {
  return [region, scope, resource, time].filter(Boolean).length + themeSeasons.length;
}

export function isletMapLocation(region: number, islet: number) {
  return { to: "/starsea", search: { region, islet } } as const;
}

export function starseaMapNavigation(search: StarseaSearch, region: number, islet?: number) {
  return {
    search: { ...search, mapRegion: search.region ? undefined : region, islet },
    replace: true,
    resetScroll: false,
  };
}

export function resolveStarseaSearch(
  {
    regions,
    islets,
  }: {
    regions: readonly ({ id: number } & SeasonTagged)[];
    islets: readonly {
      id: number;
      regions: readonly {
        id: number;
        resources?: { categories: readonly { id: number }[] } | null;
      }[];
    }[];
  },
  search: StarseaSearch,
): StarseaSearch {
  const next = resolveFilterQuery([seasonFilter(regions)], search);
  if (!regions.some(({ id }) => id === next.region)) next.region = null;
  if (
    next.resource &&
    !islets.some(({ regions }) =>
      regions.some(({ resources }) => resources?.categories.some(({ id }) => id === next.resource)),
    )
  )
    next.resource = null;
  if (next.region || !regions.some(({ id }) => id === next.mapRegion)) delete next.mapRegion;
  if (next.islet !== undefined) {
    const region = next.region ?? next.mapRegion;
    const islet = islets.find(({ id }) => id === next.islet);
    if (!islet || (region && !islet.regions.some(({ id }) => id === region))) delete next.islet;
  }
  return next;
}

export function updateStarseaSearch(previous: StarseaSearch, patch: Partial<StarseaSearch>) {
  const next = { ...previous, ...patch };
  if (
    next.region !== previous.region ||
    next.q !== previous.q ||
    next.time !== previous.time ||
    next.scope !== previous.scope ||
    next.resource !== previous.resource ||
    next.themeSeasons.join() !== previous.themeSeasons.join()
  ) {
    delete next.islet;
    delete next.mapRegion;
  }
  return next;
}
