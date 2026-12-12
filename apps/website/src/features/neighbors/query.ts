import { sortRecords } from "../omnidex/sort";
import { queryChoices } from "@/features/wiki-pages/list-page/choice-query";
import type { NeighborsData } from "./data";
import type { NeighborsSearch } from "./search";

export function queryNeighbors(
  data: NeighborsData,
  search: Pick<NeighborsSearch, "q" | "galaxy"> & Partial<Pick<NeighborsSearch, "sort">>,
) {
  const galaxy = data.galaxies.find((option) => option.value === search.galaxy);
  const result = queryChoices(data.neighbors, search.q, galaxy?.value ?? "", (neighbor) =>
    neighbor.stars.map((star) => String(star.galaxyIndex)),
  );
  return { ...result, rows: sortRecords(result.rows, search.sort ?? "original") };
}
