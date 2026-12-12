import { defineSort } from "../omnidex/sort";
import { z } from "zod";
import { stripSearchParams } from "@tanstack/react-router";
import { listLayoutSchema } from "@/features/wiki-pages/list-page/layout";

export const neighborSort = defineSort("name");
export const neighborsSearchDefaults = { sort: "original", q: "", galaxy: "" } as const;
export const neighborsSearchSchema = z.object({
  q: z.string().catch(neighborsSearchDefaults.q).default(neighborsSearchDefaults.q),
  galaxy: z
    .union([z.string().regex(/^[1-9]\d*$/), z.number().int().positive().transform(String)])
    .catch(neighborsSearchDefaults.galaxy)
    .default(neighborsSearchDefaults.galaxy),
  sort: neighborSort.schema,
  layout: listLayoutSchema,
});
export type NeighborsSearch = z.output<typeof neighborsSearchSchema>;
export const neighborsSearchMiddleware =
  stripSearchParams<NeighborsSearch>(neighborsSearchDefaults);
