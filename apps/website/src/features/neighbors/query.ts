import { queryChoices } from "@/features/wiki-pages/list-page/choice-query";
import type { NeighborsData } from "./data";
import type { NeighborsSearch } from "./search";

export function queryNeighbors(data: NeighborsData, search: Pick<NeighborsSearch, "q" | "galaxy">) {
  const galaxy = data.galaxies.find((option) => option.value === search.galaxy);
  return queryChoices(data.neighbors, search.q, galaxy?.value ?? "", (neighbor) =>
    neighbor.stars.map((star) => String(star.galaxyIndex)),
  );
}
