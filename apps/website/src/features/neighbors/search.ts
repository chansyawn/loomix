import { idList } from "@/features/omnidex/filters/search-fields";
import { layoutParam } from "@/features/wiki-pages/list-page/layout";
import { nameSort } from "@/features/wiki-pages/list-page/sort";
import { filterId, searchTerm } from "@/features/wiki-pages/list-page/search";
import { z } from "zod";
import { stripSearchParams } from "@tanstack/react-router";

export const neighborsSearchSchema = z.object({
  layout: layoutParam,
  q: searchTerm,
  sort: nameSort.schema,
  galaxy: filterId,
  themeSeasons: idList,
});
export type NeighborsSearch = z.output<typeof neighborsSearchSchema>;
export const neighborsSearchDefaults = neighborsSearchSchema.parse({});
export const neighborsSearchMiddleware =
  stripSearchParams<NeighborsSearch>(neighborsSearchDefaults);
