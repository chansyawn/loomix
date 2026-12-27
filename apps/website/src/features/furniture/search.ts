import { stripSearchParams } from "@tanstack/react-router";
import { searchTerm, viewSearch } from "@/features/wiki-pages/list-page/search";
import { defineSort, collectionSort } from "@/features/wiki-pages/list-page/sort";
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
  "themeSeasons",
  "colors",
  "materialTagIds",
  "rarities",
  "sets",
] as const;
export type FilterKey = (typeof filterKeys)[number];

const itemSort = defineSort("name", "rarity", "size", "areaLoad");

export const sortOptions = (view: View) => (view === "sets" ? collectionSort : itemSort).options();
const viewQuerySchema = z.object({
  q: searchTerm,
  sort: itemSort.schema,
  categories: idList,
  rarities: rarityList,
  themeSeasons: idList,
  sets: membershipList,
  colors: optionalIdList,
  materialTagIds: optionalIdList,
});

export type ViewQuery = z.output<typeof viewQuerySchema>;
export type Sort = ViewQuery["sort"];

export function emptyQuery(): ViewQuery {
  return viewQuerySchema.parse({});
}

const setQuerySchema = viewQuerySchema
  .pick({ q: true, sort: true, rarities: true })
  .extend({ sort: collectionSort.schema });

export const furnitureSearchSchema = viewSearch({ items: viewQuerySchema, sets: setQuerySchema });
export type FurnitureSearch = z.output<typeof furnitureSearchSchema>;
export type View = FurnitureSearch["view"];
export const furnitureSearchMiddleware = stripSearchParams<FurnitureSearch>(
  furnitureSearchSchema.parse({}),
);
