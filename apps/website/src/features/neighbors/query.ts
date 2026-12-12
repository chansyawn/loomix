import { createNameMatcher } from "@/features/name-search/matcher";
import type { NeighborsData } from "./data";
import type { NeighborsSearch } from "./search";

export function queryNeighbors(data: NeighborsData, search: Pick<NeighborsSearch, "q" | "galaxy">) {
  const matchesName = createNameMatcher(search.q);
  const galaxy = data.galaxies.find((option) => option.value === search.galaxy);
  return data.neighbors.filter(
    (neighbor) =>
      matchesName(neighbor.name) &&
      (!galaxy || neighbor.stars.some((star) => String(star.galaxyIndex) === galaxy.value)),
  );
}
