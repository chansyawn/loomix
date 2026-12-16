import { nameSort } from "@/features/wiki-pages/list-page/sort";
import { searchTerm } from "@/features/wiki-pages/list-page/search";
import { z } from "zod";
import { stripSearchParams } from "@tanstack/react-router";

export const starseaSearchDefaults = {
  sort: "original",
  q: "",
  region: null,
  category: null,
  scope: "",
} as const;

export const starseaSearchSchema = z.object({
  q: searchTerm,
  sort: nameSort.schema,
  region: z.number().int().positive().nullable().catch(null).default(null),
  category: z.number().int().positive().nullable().catch(null).default(null),
  scope: z.enum(["", "exploration", "encounter"]).catch("").default(""),
});

export type StarseaSearch = z.output<typeof starseaSearchSchema>;
export const starseaSearchMiddleware = stripSearchParams<StarseaSearch>(starseaSearchDefaults);

export function resolveStarseaSearch(
  regions: readonly { id: number }[],
  search: StarseaSearch,
  islets: readonly { category: number }[],
): StarseaSearch {
  return {
    ...search,
    region: regions.some((region) => region.id === search.region) ? search.region : null,
    category: islets.some((islet) => islet.category === search.category) ? search.category : null,
  };
}
