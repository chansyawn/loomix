import { stripSearchParams } from "@tanstack/react-router";
import { searchTerm, viewSearch } from "@/features/wiki-pages/list-page/search";
import { collectionSort, recordSort } from "@/features/wiki-pages/list-page/sort";
import {
  optionalIdList,
  membershipList,
  rarityList,
  idList,
} from "@/features/omnidex/filters/search-fields";
export { missing, ungrouped } from "@/features/omnidex/filters/search-fields";
import { z } from "zod";

export const filterKeys = [
  "categories",
  "colors",
  "styles",
  "materialTagIds",
  "rarities",
  "themeSeasons",
  "outfits",
] as const;
export type FilterKey = (typeof filterKeys)[number];

export const sortOptions = (view: View) =>
  (view === "outfits" ? collectionSort : recordSort).options();
const base = z.object({
  q: searchTerm,
  sort: recordSort.schema,
  rarities: rarityList,
});
const viewQuerySchema = base.extend({
  categories: idList,
  themeSeasons: idList,
  outfits: membershipList,
  colors: optionalIdList,
  materialTagIds: optionalIdList,
  styles: optionalIdList,
});
export type ViewQuery = z.output<typeof viewQuerySchema>;
export function emptyQuery(): ViewQuery {
  return viewQuerySchema.parse({});
}

const categorizedQuery = base.extend({ categories: idList });
export const clothingSearchSchema = viewSearch({
  items: viewQuerySchema,
  outfits: base.extend({ sort: collectionSort.schema }),
  appearances: categorizedQuery,
  neighborOutfit: categorizedQuery,
  toolSkins: base.extend({ themeSeasons: idList }),
});
export type ClothingSearch = z.output<typeof clothingSearchSchema>;
export type View = ClothingSearch["view"];
export const clothingSearchMiddleware = stripSearchParams<ClothingSearch>(
  clothingSearchSchema.parse({}),
);
