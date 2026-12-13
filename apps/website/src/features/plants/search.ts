import { stripSearchParams } from "@tanstack/react-router";
import { searchTerm, viewSearch } from "@/features/wiki-pages/list-page/search";
import { defineSort, collectionSort, recordSort } from "@/features/wiki-pages/list-page/sort";
import {
  missing,
  optionalIdList,
  membershipList,
  rarityList,
  idList,
  filterList,
} from "@/features/omnidex/filters/search-fields";
export { missing, ungrouped } from "@/features/omnidex/filters/search-fields";
import { z } from "zod";

export const filterKeys = [
  "groups",
  "categories",
  "galaxies",
  "flowerColors",
  "harvestCounts",
  "rarities",
  "series",
] as const;
export type FilterKey = (typeof filterKeys)[number];

const itemSort = defineSort("name", "rarity", "harvestCount");
const seedSort = defineSort("name", "harvestCount");
export const sortOptions = (view: View) =>
  (view === "series"
    ? collectionSort
    : view === "seeds"
      ? seedSort
      : view === "stocks"
        ? recordSort
        : itemSort
  ).options();
const viewQuerySchema = z.object({
  q: searchTerm,
  sort: itemSort.schema,
  rarities: rarityList,
  groups: idList,
  categories: idList,
  galaxies: optionalIdList,
  flowerColors: optionalIdList,
  series: membershipList,
  harvestCounts: filterList(/^(0|[1-9]\d*)$/, missing),
});

export type ViewQuery = z.output<typeof viewQuerySchema>;
export type Sort = ViewQuery["sort"];

export function emptyQuery(): ViewQuery {
  return viewQuerySchema.parse({});
}

const seriesQuerySchema = viewQuerySchema
  .pick({ q: true, sort: true, rarities: true, flowerColors: true })
  .extend({ sort: collectionSort.schema });
const stockQuerySchema = viewQuerySchema.pick({ q: true, sort: true }).extend({
  sort: recordSort.schema,
  categories: filterList(/^(cropPlant|flowerPlant|growthStage)$/),
});
const seedQuerySchema = z.object({
  q: searchTerm,
  sort: seedSort.schema,
  series: membershipList,
  harvestCounts: viewQuerySchema.shape.harvestCounts,
});

export const plantsSearchSchema = viewSearch({
  items: viewQuerySchema,
  series: seriesQuerySchema,
  seeds: seedQuerySchema,
  stocks: stockQuerySchema,
});
export type PlantsSearch = z.output<typeof plantsSearchSchema>;
export type View = PlantsSearch["view"];
export const plantsSearchMiddleware = stripSearchParams<PlantsSearch>(plantsSearchSchema.parse({}));
