import {
  missing,
  optionalIdList,
  membershipList,
  rarityList,
  filterList,
  sortField,
} from "@/features/omnidex/search-fields";
export { missing, sortOptions, ungrouped } from "@/features/omnidex/search-fields";
import type { SearchMiddleware } from "@tanstack/react-router";
import { z } from "zod";
import { listLayoutSchema } from "@/features/wiki-pages/list-page/layout";
import {
  compactIngredientsQuery,
  emptyIngredientsQuery,
  ingredientTagIdsSchema,
  ingredientsQuerySchema,
} from "./ingredients/search";
import type { IngredientsQuery } from "./ingredients/search";

export const filterKeys = [
  "difficulties",
  "difficultyRequirements",
  "tastes",
  "galaxyFlavors",
  "cookwares",
  "effects",
  "rarities",
  "series",
  "ingredientCategories",
  "ingredientColors",
  "ingredientQualities",
] as const;
export type FilterKey = (typeof filterKeys)[number];

const viewQuerySchema = z.object({
  q: z.string().catch("").default(""),
  sort: sortField,
  rarities: rarityList,
  difficulties: optionalIdList,
  difficultyRequirements: filterList(/^(?:none|(?:level|category)-\d+)$/, missing),
  tastes: filterList(/^(sweet|salty)$/, missing),
  galaxyFlavors: optionalIdList,
  cookwares: optionalIdList,
  effects: filterList(/^(?:[1-9]\d*|strength-\d+)$/, missing),
  series: membershipList,
  ingredientCategories: ingredientTagIdsSchema.default([]),
  ingredientColors: ingredientTagIdsSchema.default([]),
  ingredientQualities: ingredientTagIdsSchema.default([]),
});

export type ViewQuery = z.output<typeof viewQuerySchema>;
export type Sort = ViewQuery["sort"];
export type DishView = "items" | "series";
export type View = DishView | "ingredients";
export type DishesSearch = {
  view: View;
  layout?: "grid" | "table";
  items: ViewQuery;
  series: ViewQuery;
  ingredients: IngredientsQuery;
};
export type DishesSearchInput = z.input<typeof dishesSearchSchema>;

export function emptyQuery(): ViewQuery {
  return viewQuerySchema.parse({});
}

const seriesQuerySchema = viewQuerySchema
  .pick({ q: true, sort: true, rarities: true })
  .transform((query): ViewQuery => ({ ...emptyQuery(), ...query }));

export const dishesSearchSchema = z.object({
  layout: listLayoutSchema,
  view: z.enum(["items", "ingredients", "series"]).catch("items").default("items"),
  items: viewQuerySchema.prefault({}).catch(emptyQuery),
  series: seriesQuerySchema.prefault({}).catch(emptyQuery),
  ingredients: ingredientsQuerySchema.prefault({}).catch(emptyIngredientsQuery),
});

export function updateViewQuery(search: DishesSearch, patch: Partial<ViewQuery>): DishesSearch {
  if (search.view === "ingredients") return search;
  return { ...search, [search.view]: { ...search[search.view], ...patch } };
}

function compactQuery(query: ViewQuery): Partial<ViewQuery> {
  const result: Partial<ViewQuery> = {};
  if (query.q !== "") result.q = query.q;
  if (query.sort !== "original") result.sort = query.sort;
  for (const key of filterKeys) if (query[key].length > 0) result[key] = query[key];
  return result;
}

export function compactDishesSearch(input: DishesSearchInput): DishesSearchInput {
  const search = dishesSearchSchema.parse(input);
  const items = compactQuery(search.items);
  const series = compactQuery(search.series);
  const ingredients = compactIngredientsQuery(search.ingredients);
  return {
    ...(search.layout ? { layout: search.layout } : {}),
    ...(search.view !== "items" ? { view: search.view } : {}),
    ...(Object.keys(items).length > 0 ? { items } : {}),
    ...(Object.keys(series).length > 0 ? { series } : {}),
    ...(Object.keys(ingredients).length > 0 ? { ingredients } : {}),
  };
}

export const compactDishesSearchMiddleware: SearchMiddleware<DishesSearch> = ({ search, next }) => {
  const result = next(search);
  const {
    layout: _layout,
    view: _view,
    items: _items,
    series: _series,
    ingredients: _ingredients,
    ...other
  } = result;
  return { ...other, ...compactDishesSearch(result) } as DishesSearch;
};
