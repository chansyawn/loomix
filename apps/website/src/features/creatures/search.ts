import { stripSearchParams } from "@tanstack/react-router";
import { searchTerm, viewSearch } from "@/features/wiki-pages/list-page/search";
import { defineSort, collectionSort } from "@/features/wiki-pages/list-page/sort";
import {
  missing,
  membershipList,
  rarityList,
  idList,
  filterList,
} from "@/features/omnidex/filters/search-fields";
export { missing, ungrouped } from "@/features/omnidex/filters/search-fields";
import { z } from "zod";

export const filterKeys = [
  "categories",
  "regions",
  "habitats",
  "themeSeasons",
  "seasons",
  "times",
  "weather",
  "rarities",
  "series",
] as const;
export type FilterKey = (typeof filterKeys)[number];

const itemSort = defineSort("name", "rarity", "minSize", "maxSize");

export const sortOptions = (view: View) =>
  (view === "series" ? collectionSort : itemSort).options();
const viewQuerySchema = z.object({
  q: searchTerm,
  sort: itemSort.schema,
  rarities: rarityList,
  categories: idList,
  regions: filterList(/^Codex_Galaxy_\w+$/, missing),
  habitats: filterList(/^CHabitat_Habitat_\w+$/, missing),
  themeSeasons: idList,
  seasons: filterList(/^(Spring|Summer|Autumn|Winter|AllSeason)$/, missing),
  times: filterList(/^Codex_Time_(All|Day|Night)$/, missing),
  weather: filterList(/^WeatherMode_(All|Rain|Snow|Sunny)$/, missing),
  series: membershipList,
});
export type ViewQuery = z.output<typeof viewQuerySchema>;
export type Sort = ViewQuery["sort"];
export function emptyQuery(): ViewQuery {
  return viewQuerySchema.parse({});
}
const seriesQuerySchema = viewQuerySchema
  .pick({ q: true, sort: true, rarities: true, themeSeasons: true })
  .extend({ sort: collectionSort.schema });
export const creaturesSearchSchema = viewSearch({
  items: viewQuerySchema,
  series: seriesQuerySchema,
});
export type CreaturesSearch = z.output<typeof creaturesSearchSchema>;
export type View = CreaturesSearch["view"];
export const creaturesSearchMiddleware = stripSearchParams<CreaturesSearch>(
  creaturesSearchSchema.parse({}),
);
