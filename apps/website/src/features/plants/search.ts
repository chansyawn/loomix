import { defineSort, collectionSort, recordSort } from "@/features/omnidex/sort";
import {
  missing,
  optionalIdList,
  membershipList,
  rarityList,
  idList,
  filterList,
} from "@/features/omnidex/search-fields";
export { missing, ungrouped } from "@/features/omnidex/search-fields";
import type { SearchMiddleware } from "@tanstack/react-router";
import { z } from "zod";
import { listLayoutSchema } from "@/features/wiki-pages/list-page/layout";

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
  q: z.string().catch("").default(""),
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
const views = ["items", "series", "seeds", "stocks"] as const;
export type View = (typeof views)[number];
export type PlantsSearch = {
  view: View;
  layout?: "grid" | "table";
  items: ViewQuery;
  series: ViewQuery;
  seeds: ViewQuery;
  stocks: ViewQuery;
};
export type PlantsSearchInput = z.input<typeof plantsSearchSchema>;

export function emptyQuery(): ViewQuery {
  return viewQuerySchema.parse({});
}

const seriesQuerySchema = viewQuerySchema
  .pick({ q: true, sort: true, rarities: true, flowerColors: true })
  .extend({ sort: collectionSort.schema })
  .transform((query): ViewQuery => ({ ...emptyQuery(), ...query }));
const stockQuerySchema = viewQuerySchema
  .pick({ q: true, sort: true })
  .extend({
    sort: recordSort.schema,
    categories: filterList(/^(cropPlant|flowerPlant|growthStage)$/),
  })
  .transform((query): ViewQuery => ({
    ...emptyQuery(),
    ...query,
  }));
const seedQuerySchema = z
  .object({
    q: z.string().catch("").default(""),
    sort: seedSort.schema,
    series: membershipList,
    harvestCounts: viewQuerySchema.shape.harvestCounts,
  })
  .transform((query): ViewQuery => ({ ...emptyQuery(), ...query }));

export const plantsSearchSchema = z.object({
  layout: listLayoutSchema,
  view: z.enum(views).catch("items").default("items"),
  items: viewQuerySchema.prefault({}).catch(emptyQuery),
  series: seriesQuerySchema.prefault({}).catch(emptyQuery),
  seeds: seedQuerySchema.prefault({}).catch(emptyQuery),
  stocks: stockQuerySchema.prefault({}).catch(emptyQuery),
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
  const stocks = compactQuery(search.stocks);
  return {
    ...(search.layout ? { layout: search.layout } : {}),
    ...(search.view !== "items" ? { view: search.view } : {}),
    ...(Object.keys(items).length > 0 ? { items } : {}),
    ...(Object.keys(series).length > 0 ? { series } : {}),
    ...(Object.keys(seeds).length > 0 ? { seeds } : {}),
    ...(Object.keys(stocks).length ? { stocks } : {}),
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
    stocks: _stocks,
    ...other
  } = result;
  return { ...other, ...compactPlantsSearch(result) } as PlantsSearch;
};
