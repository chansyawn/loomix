import { sortRecords } from "@/features/wiki-pages/list-page/sort";
import { createNameMatcher } from "@/features/name-search/matcher";
import { createFilterCounter } from "@/features/omnidex/filters/filter-counts";
import { resolveFilterQuery } from "@/features/omnidex/filters/filter-types";
import { seasonFilter, seasonValues } from "@/features/seasons/filter";
import type { NeighborsData } from "./data";
import type { NeighborsSearch } from "./search";

export function queryNeighbors(
  data: NeighborsData,
  search: Pick<NeighborsSearch, "q" | "galaxy"> &
    Partial<Pick<NeighborsSearch, "sort" | "themeSeasons">>,
) {
  const galaxy = data.galaxies.find((option) => option.value === String(search.galaxy ?? ""));
  const group = seasonFilter(data.neighbors);
  const { themeSeasons } = resolveFilterQuery([group], { themeSeasons: search.themeSeasons ?? [] });
  const counter = createFilterCounter<"galaxy" | "themeSeasons">({
    galaxy: galaxy ? [galaxy.value] : [],
    themeSeasons,
  });
  const matches = createNameMatcher(search.q);
  const rows = data.neighbors.filter(
    (neighbor) =>
      matches(neighbor) &&
      counter.matches({
        galaxy: [
          "",
          ...neighbor.stars.flatMap((star) => (star.galaxyIndex ? [String(star.galaxyIndex)] : [])),
        ],
        themeSeasons: seasonValues(neighbor),
      }),
  );
  return {
    rows: sortRecords(rows, search.sort ?? "original"),
    counts: counter.countsFor("galaxy"),
    galaxy,
    themeSeasons,
    groups: counter.groups([group]),
  };
}
