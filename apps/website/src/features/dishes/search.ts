import { stripSearchParams } from "@tanstack/react-router";
import { searchTerm, viewSearch } from "@/features/wiki-pages/list-page/search";
import { defineSort, collectionSort } from "@/features/wiki-pages/list-page/sort";
import {
  missing,
  optionalIdList,
  membershipList,
  rarityList,
  filterList,
} from "@/features/omnidex/filters/search-fields";
export { missing, ungrouped } from "@/features/omnidex/filters/search-fields";
import { z } from "zod";
import { ingredientTagIdsSchema, ingredientsQuerySchema } from "./ingredients/search";

export const filterKeys = [
  "tastes",
  "difficulties",
  "cookwares",
  "galaxyFlavors",
  "effects",
  "ingredientCategories",
  "ingredientColors",
  "ingredientQualities",
  "difficultyRequirements",
  "rarities",
  "series",
] as const;
export type FilterKey = (typeof filterKeys)[number];

const itemSort = defineSort("name", "rarity", "strength", "difficulty");

export const sortOptions = (view: DishView) =>
  (view === "series" ? collectionSort : itemSort).options();
const strengthBound = z.number().int().nonnegative().nullable().catch(null).default(null);
const viewQuerySchema = z.object({
  q: searchTerm,
  sort: itemSort.schema,
  rarities: rarityList,
  difficulties: optionalIdList,
  difficultyRequirements: filterList(/^(?:none|(?:level|category)-\d+)$/, missing),
  tastes: filterList(/^(sweet|salty)$/, missing),
  galaxyFlavors: optionalIdList,
  cookwares: optionalIdList,
  effects: optionalIdList,
  minStrength: strengthBound,
  maxStrength: strengthBound,
  series: membershipList,
  ingredientCategories: ingredientTagIdsSchema.default([]),
  ingredientColors: ingredientTagIdsSchema.default([]),
  ingredientQualities: ingredientTagIdsSchema.default([]),
});

export type ViewQuery = z.output<typeof viewQuerySchema>;
export type Sort = ViewQuery["sort"];
export type DishView = "items" | "series";

export function emptyQuery(): ViewQuery {
  return viewQuerySchema.parse({});
}

const seriesQuerySchema = viewQuerySchema
  .pick({ q: true, sort: true, rarities: true })
  .extend({ sort: collectionSort.schema });

export const dishesSearchSchema = viewSearch({
  items: viewQuerySchema,
  series: seriesQuerySchema,
  ingredients: ingredientsQuerySchema,
});
export type DishesSearch = z.output<typeof dishesSearchSchema>;
export type View = DishesSearch["view"];
export const dishesSearchMiddleware = stripSearchParams<DishesSearch>(dishesSearchSchema.parse({}));
