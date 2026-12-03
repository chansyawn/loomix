import type { SearchMiddleware } from "@tanstack/react-router";
import { z } from "zod";
import { listLayoutSchema } from "@/features/wiki-pages/list-page/layout";
import {
  compactIngredientsQuery,
  emptyIngredientsQuery,
  ingredientTagIdsSchema,
  ingredientsQuerySchema,
} from "../ingredients/search";
import type { IngredientsQuery } from "../ingredients/search";

export const missing = "__missing";
export const ungrouped = "__ungrouped";
export const sortOptions = {
  original: "默认顺序",
  "name-asc": "名称：升序",
  "name-desc": "名称：降序",
  "quality-asc": "品阶：从低到高",
  "quality-desc": "品阶：从高到低",
  ...memberSortOptions,
};
export const filterKeys = [
  "difficulties",
  "difficultyRequirements",
  "tastes",
  "galaxyFlavors",
  "cookwares",
  "effects",
  "qualities",
  "series",
  "ingredientCategories",
  "ingredientColors",
  "ingredientQualities",
] as const;
export type FilterKey = (typeof filterKeys)[number];

const stringList = z
  .array(z.unknown())
  .catch([])
  .transform((values) => [
    ...new Set(
      values.filter((value): value is string => typeof value === "string" && value.length > 0),
    ),
  ]);

const choices = (allowed: string[]) =>
  stringList.transform((values) =>
    values.filter((value) => value === missing || allowed.includes(value)),
  );

const viewQuerySchema = z.object({
  q: z.string().catch("").default(""),
  sort: z
    .enum(Object.keys(sortOptions) as (keyof typeof sortOptions)[])
    .catch("original")
    .default("original"),
  difficulties: stringList.default([]),
  difficultyRequirements: stringList.default([]),
  tastes: stringList.default([]),
  galaxyFlavors: stringList.default([]),
  cookwares: stringList.default([]),
  effects: stringList.default([]),
  qualities: choices(["0", "1", "2", "3", "4"]).default([]),
  series: stringList.default([]),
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
  .pick({ q: true, sort: true, qualities: true })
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
import { memberSortOptions } from "../sort";
