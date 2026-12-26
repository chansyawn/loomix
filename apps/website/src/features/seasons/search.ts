import { stripSearchParams } from "@tanstack/react-router";
import { z } from "zod";
import { filterId } from "@/features/wiki-pages/list-page/search";
import type { SeasonMark } from "./relations";
import type { Season } from "./data";

export const seasonsSearch = z
  .object({
    season: filterId,
    view: z
      .enum(["overview", "keepsakes", "rewards", "story"])
      .catch("overview")
      .default("overview"),
    neighbor: filterId,
    chapter: filterId,
  })
  .transform((query) => ({
    ...query,
    neighbor: query.view === "keepsakes" ? query.neighbor : null,
    chapter: query.view === "story" ? query.chapter : null,
  }));
export type SeasonsSearch = z.output<typeof seasonsSearch>;
export const seasonsMiddleware = stripSearchParams<SeasonsSearch>(seasonsSearch.parse({}));

export function selectSeason(seasons: Season[], id: number | null, now = Date.now()) {
  const requested = seasons.find((season) => season.id === id);
  if (requested) return requested;
  const started = seasons.filter(
    ({ calendar }) => calendar && Date.parse(calendar.startsAt) <= now,
  );
  return (
    started.sort(
      (a, b) => Date.parse(b.calendar!.startsAt) - Date.parse(a.calendar!.startsAt) || b.id - a.id,
    )[0] ?? [...seasons].sort((a, b) => b.id - a.id)[0]
  );
}
export function seasonLocation(season: number, view: SeasonsSearch["view"] = "overview") {
  return { to: "/seasons", search: { season, view } } as const;
}
export function markLocation({ id, exchange }: SeasonMark) {
  if (!exchange) return seasonLocation(id);
  return {
    to: "/seasons",
    search: { season: id, view: "keepsakes", neighbor: exchange.neighborId },
    hash: keepsakeAnchor(exchange.keepsakeId),
  } as const;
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
