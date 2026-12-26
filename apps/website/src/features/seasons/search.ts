import { stripSearchParams } from "@tanstack/react-router";
import { z } from "zod";
import { filterId } from "@/features/wiki-pages/list-page/search";
import { m } from "@/paraglide/messages.js";
import type { SeasonMark } from "./relations";

export const seasonsSearch = z
  .object({
    season: filterId,
    view: z
      .enum(["overview", "keepsakes", "rewards", "story"])
      .catch("overview")
      .default("overview"),
    neighbor: filterId,
    chapter: filterId,
    compare: z.boolean().catch(false).default(false),
  })
  .transform((query) => ({
    ...query,
    neighbor: query.view === "keepsakes" ? query.neighbor : null,
    chapter: query.view === "story" ? query.chapter : null,
    compare: query.view === "keepsakes" && query.compare,
  }));
export type SeasonsSearch = z.output<typeof seasonsSearch>;
export const seasonsMiddleware = stripSearchParams<SeasonsSearch>(seasonsSearch.parse({}));

export function seasonViewSearch(season: number, view: SeasonsSearch["view"]): SeasonsSearch {
  return { season, view, neighbor: null, chapter: null, compare: false };
}
export function seasonLocation(season: number, view: SeasonsSearch["view"] = "overview") {
  return { to: "/seasons", search: { season, view } } as const;
}
export function markLink(
  { id, name, exchange }: SeasonMark,
  itemId?: number,
  index = __SEASON_NAVIGATION__,
) {
  const target = itemId === undefined ? undefined : index[id]?.rewards[itemId];
  if (target?.kind === "wonder")
    return {
      label: `${name} · ${m.wonder_keepsakes()}`,
      destination: { ...seasonLocation(id, "keepsakes"), hash: wonderAnchor(target.id) },
    };
  if (target?.kind === "milestone")
    return {
      label: `${name} · ${m.collection_rewards()}`,
      destination: { ...seasonLocation(id, "rewards"), hash: milestoneAnchor(target.id) },
    };
  if (target !== null && exchange)
    return {
      label: `${name} · ${m.neighbor_keepsakes()}`,
      destination: {
        to: "/seasons",
        search: { season: id, view: "keepsakes", neighbor: exchange.neighborId },
        hash: keepsakeAnchor(exchange.keepsakeId),
      } as const,
    };
  return { label: name, destination: seasonLocation(id) };
}
export function keepsakeAnchor(id: number) {
  return `keepsake-${id}`;
}
export function wonderAnchor(id: number) {
  return `wonder-${id}`;
}
export function milestoneAnchor(id: number, seasonId?: number) {
  return seasonId === undefined ? `milestone-${id}` : `milestone-${seasonId}-${id}`;
}
