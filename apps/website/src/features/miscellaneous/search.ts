import { layoutParam } from "@/features/wiki-pages/list-page/layout";
import { stripSearchParams } from "@tanstack/react-router";
import { searchTerm } from "@/features/wiki-pages/list-page/search";
import { recordSort } from "@/features/wiki-pages/list-page/sort";
import { filterList, rarityList, idList } from "@/features/omnidex/filters/search-fields";
export { missing } from "@/features/omnidex/filters/search-fields";
import { z } from "zod";

export const sortOptions = recordSort.options;
const itemQuerySchema = z.object({
  q: searchTerm,
  sort: recordSort.schema,
  rarities: rarityList,
  themeSeasons: idList,
  utilityTypes: filterList(/^(giftBox|other)$/),
});

export type MiscellaneousQuery = z.output<typeof itemQuerySchema>;
export type MiscellaneousSearch = z.output<typeof miscellaneousSearchSchema>;

export function emptyQuery(): MiscellaneousQuery {
  return itemQuerySchema.parse({});
}

export const miscellaneousSearchSchema = itemQuerySchema
  .extend({
    layout: layoutParam,
    view: z.enum(["items", "utilities"]).catch("items").default("items"),
  })
  .transform((search) => ({
    ...search,
    themeSeasons: search.view === "utilities" ? search.themeSeasons : [],
  }));
export const miscellaneousSearchMiddleware = stripSearchParams<MiscellaneousSearch>(
  miscellaneousSearchSchema.parse({}),
);
