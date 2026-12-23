import { starseaLayoutSchema } from "./preferences";
import { nameSort } from "@/features/wiki-pages/list-page/sort";
import { searchTerm } from "@/features/wiki-pages/list-page/search";
import { z } from "zod";
import { stripSearchParams } from "@tanstack/react-router";

export const starseaSearchDefaults = {
  sort: "original",
  q: "",
  region: null,
  scope: "",
} as const;

const identifier = z.number().int().positive();

export const starseaSearchSchema = z.object({
  layout: starseaLayoutSchema.optional().catch(undefined),
  q: searchTerm,
  sort: nameSort.schema,
  region: identifier.nullable().catch(null).default(null),
  mapRegion: identifier.optional().catch(undefined),
  islet: identifier.optional().catch(undefined),
  scope: z.enum(["", "exploration", "encounter"]).catch("").default(""),
});

export type StarseaSearch = z.output<typeof starseaSearchSchema>;
export const starseaSearchMiddleware = stripSearchParams<StarseaSearch>(starseaSearchDefaults);

export function isletMapLocation(region: number, islet: number) {
  return { to: "/starsea", search: { layout: "map", region, islet } } as const;
}

export function resolveStarseaSearch(
  regions: readonly { id: number }[],
  search: StarseaSearch,
): StarseaSearch {
  const { mapRegion, ...rest } = search;
  const region = regions.some(({ id }) => id === search.region) ? search.region : null;
  if (!region && regions.some(({ id }) => id === mapRegion)) return { ...rest, region, mapRegion };
  return { ...rest, region };
}

export function updateStarseaSearch(previous: StarseaSearch, patch: Partial<StarseaSearch>) {
  const next = { ...previous, ...patch };
  if (next.region !== previous.region || next.q !== previous.q || next.scope !== previous.scope) {
    delete next.islet;
    delete next.mapRegion;
  }
  return next;
}
