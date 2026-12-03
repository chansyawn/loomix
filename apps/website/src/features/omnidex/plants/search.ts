import type { SearchMiddleware } from "@tanstack/react-router";
import { z } from "zod";
import { listLayoutSchema } from "@/features/wiki-pages/list-page/layout";

export const missing = "__missing";
export const ungrouped = "__ungrouped";
export const sortOptions = {
  original: "默认顺序",
  "name-asc": "名称：升序",
  "name-desc": "名称：降序",
  "quality-asc": "品阶：从低到高",
  "quality-desc": "品阶：从高到低",
  ...memberSortOptions,
  ...harvestSortOptions,
};
export const seedSortOptions = {
  original: sortOptions.original,
  "name-asc": sortOptions["name-asc"],
  "name-desc": sortOptions["name-desc"],
  ...harvestSortOptions,
} satisfies Partial<Record<Sort, string>>;
export const filterKeys = [
  "categories",
  "qualities",
  "galaxies",
  "series",
  "harvestCounts",
  "flowerColors",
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

const viewQuerySchema = z.object({
  q: z.string().catch("").default(""),
  sort: z
    .enum(Object.keys(sortOptions) as (keyof typeof sortOptions)[])
    .catch("original")
    .default("original"),
  categories: stringList.default([]),
  qualities: stringList
    .transform((values) => values.filter((value) => value === missing || /^[0-4]$/.test(value)))
    .default([]),
  galaxies: stringList.default([]),
  flowerColors: stringList.default([]),
  series: stringList.default([]),
  harvestCounts: stringList
    .transform((values) =>
      values.filter((value) => value === missing || /^(0|[1-9]\d*)$/.test(value)),
    )
    .default([]),
});

export type ViewQuery = z.output<typeof viewQuerySchema>;
export type Sort = ViewQuery["sort"];
export type SeedSort = keyof typeof seedSortOptions;
export type SeedQuery = ViewQuery & { sort: SeedSort };
const views = ["items", "series", "seeds", "harvestablePlants"] as const;
export type View = (typeof views)[number];
export type PlantsSearch = {
  view: View;
  layout?: "grid" | "table";
  items: ViewQuery;
  series: ViewQuery;
  seeds: SeedQuery;
  harvestablePlants: ViewQuery;
};
export type PlantsSearchInput = z.input<typeof plantsSearchSchema>;

export function emptyQuery(): ViewQuery {
  return viewQuerySchema.parse({});
}

function emptySeedQuery(): SeedQuery {
  return { ...emptyQuery(), sort: "original" };
}

const seriesQuerySchema = viewQuerySchema
  .pick({ q: true, sort: true, qualities: true, flowerColors: true })
  .transform((query): ViewQuery => ({ ...emptyQuery(), ...query }));
const harvestableQuerySchema = viewQuerySchema
  .pick({ q: true, sort: true, categories: true })
  .transform((query): ViewQuery => ({
    ...emptyQuery(),
    ...query,
    categories: query.categories.filter((category) =>
      ["作物株", "花株", "生长阶段"].includes(category),
    ),
  }));
const seedQuerySchema = z
  .object({
    q: z.string().catch("").default(""),
    sort: z
      .enum(Object.keys(seedSortOptions) as SeedSort[])
      .catch("original")
      .default("original"),
    series: stringList.default([]),
    harvestCounts: stringList
      .transform((values) =>
        values.filter((value) => value === missing || /^(0|[1-9]\d*)$/.test(value)),
      )
      .default([]),
  })
  .transform((query): SeedQuery => ({ ...emptySeedQuery(), ...query }));

export const plantsSearchSchema = z.object({
  layout: listLayoutSchema,
  view: z.enum(views).catch("items").default("items"),
  items: viewQuerySchema.prefault({}).catch(emptyQuery),
  series: seriesQuerySchema.prefault({}).catch(emptyQuery),
  seeds: seedQuerySchema.prefault({}).catch(emptySeedQuery),
  harvestablePlants: harvestableQuerySchema.prefault({}).catch(emptyQuery),
});

export function updateViewQuery(search: PlantsSearch, patch: Partial<ViewQuery>): PlantsSearch {
  return { ...search, [search.view]: { ...search[search.view], ...patch } } as PlantsSearch;
}

function compactQuery(query: ViewQuery): Partial<ViewQuery> {
  const result: Partial<ViewQuery> = {};
  if (query.q !== "") result.q = query.q;
  if (query.sort !== "original") result.sort = query.sort;
  for (const key of filterKeys) if (query[key].length > 0) result[key] = query[key];
  return result;
}

export function compactPlantsSearch(input: PlantsSearchInput | PlantsSearch): PlantsSearch {
  const search = plantsSearchSchema.parse(input);
  const items = compactQuery(search.items);
  const series = compactQuery(search.series);
  const seeds = compactQuery(search.seeds);
  const harvestablePlants = compactQuery(search.harvestablePlants);
  return {
    ...(search.layout ? { layout: search.layout } : {}),
    ...(search.view !== "items" ? { view: search.view } : {}),
    ...(Object.keys(items).length > 0 ? { items } : {}),
    ...(Object.keys(series).length > 0 ? { series } : {}),
    ...(Object.keys(seeds).length > 0 ? { seeds } : {}),
    ...(Object.keys(harvestablePlants).length ? { harvestablePlants } : {}),
  } as PlantsSearch;
}

export const compactPlantsSearchMiddleware: SearchMiddleware<PlantsSearch> = ({ search, next }) => {
  const result = next(search);
  const {
    layout: _layout,
    view: _view,
    items: _items,
    series: _series,
    seeds: _seeds,
    harvestablePlants: _harvestablePlants,
    ...other
  } = result;
  return { ...other, ...compactPlantsSearch(result) } as PlantsSearch;
};
import { harvestSortOptions, memberSortOptions } from "../sort";
