import { layoutParam } from "@/features/wiki-pages/list-page/layout";
import { nameSort } from "@/features/wiki-pages/list-page/sort";
import { searchTerm } from "@/features/wiki-pages/list-page/search";
import { z } from "zod";
import { stripSearchParams } from "@tanstack/react-router";
import { queryChoices } from "@/features/wiki-pages/list-page/choice-query";
import type { VignetteSummary } from "./view";

export const vignetteSearchDefaults = { sort: "original", q: "", site: null } as const;

export const vignetteSearchSchema = z.object({
  layout: layoutParam,
  q: searchTerm,
  sort: nameSort.schema,
  site: z.enum(["land", "water-edge", "beach"]).nullable().catch(null).default(null),
});

export type VignetteSearch = z.output<typeof vignetteSearchSchema>;
export const vignetteSearchMiddleware = stripSearchParams<VignetteSearch>(vignetteSearchDefaults);

export function filterVignettes(templates: VignetteSummary[], search: VignetteSearch) {
  return queryChoices(templates, search, search.site ?? "", (entry) => [entry.site]);
}
