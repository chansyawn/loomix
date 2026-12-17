import { layoutParam } from "@/features/wiki-pages/list-page/layout";
import { nameSort } from "@/features/wiki-pages/list-page/sort";
import { searchTerm } from "@/features/wiki-pages/list-page/search";
import { z } from "zod";
import { stripSearchParams } from "@tanstack/react-router";

export const neighborsSearchDefaults = { sort: "original", q: "", galaxy: "" } as const;
export const neighborsSearchSchema = z.object({
  layout: layoutParam,
  q: searchTerm,
  sort: nameSort.schema,
  galaxy: z
    .union([z.string().regex(/^[1-9]\d*$/), z.number().int().positive().transform(String)])
    .catch(neighborsSearchDefaults.galaxy)
    .default(neighborsSearchDefaults.galaxy),
});
export type NeighborsSearch = z.output<typeof neighborsSearchSchema>;
export const neighborsSearchMiddleware =
  stripSearchParams<NeighborsSearch>(neighborsSearchDefaults);
