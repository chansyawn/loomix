import { defineSort, collectionSort } from "@/features/omnidex/sort";
import {
  optionalIdList,
  membershipList,
  rarityList,
  idList,
} from "@/features/omnidex/search-fields";
export { missing, ungrouped } from "@/features/omnidex/search-fields";
import type { SearchMiddleware } from "@tanstack/react-router";
import { z } from "zod";
import { listLayoutSchema } from "@/features/wiki-pages/list-page/layout";

export const filterKeys = [
  "categories",
  "types",
  "colors",
  "materialTagIds",
  "rarities",
  "sets",
] as const;
export type FilterKey = (typeof filterKeys)[number];

const itemSort = defineSort("name", "rarity", "size");

export const sortOptions = (view: View) => (view === "sets" ? collectionSort : itemSort).options();
const viewQuerySchema = z.object({
  q: z.string().catch("").default(""),
  sort: itemSort.schema,
  categories: idList,
  types: idList,
  rarities: rarityList,
  sets: membershipList,
  colors: optionalIdList,
  materialTagIds: optionalIdList,
});

export type ViewQuery = z.output<typeof viewQuerySchema>;
export type Sort = ViewQuery["sort"];

export function emptyQuery(): ViewQuery {
  return viewQuerySchema.parse({});
}

const itemQuerySchema = viewQuerySchema;

const setQuerySchema = viewQuerySchema
  .pick({ q: true, sort: true, rarities: true })
  .extend({ sort: collectionSort.schema })
  .transform((query): ViewQuery => ({ ...emptyQuery(), ...query }));

export const furnitureSearchSchema = z.object({
  view: z.enum(["items", "sets"]).catch("items").default("items"),
  layout: listLayoutSchema,
  items: itemQuerySchema.prefault({}).catch(emptyQuery),
  sets: setQuerySchema.prefault({}).catch(emptyQuery),
});

export type FurnitureSearchInput = z.input<typeof furnitureSearchSchema>;
export type FurnitureSearch = z.output<typeof furnitureSearchSchema>;
export type View = FurnitureSearch["view"];

export function updateViewQuery(
  search: FurnitureSearch,
  patch: Partial<ViewQuery>,
): FurnitureSearch {
  return { ...search, [search.view]: { ...search[search.view], ...patch } };
}

function compactQuery(query: ViewQuery): Partial<ViewQuery> {
  const result: Partial<ViewQuery> = {};
  if (query.q !== "") result.q = query.q;
  if (query.sort !== "original") result.sort = query.sort;
  for (const key of filterKeys) {
    if (query[key].length > 0) result[key] = query[key];
  }
  return result;
}

export function compactFurnitureSearch(input: FurnitureSearchInput): FurnitureSearchInput {
  const search = furnitureSearchSchema.parse(input);
  const items = compactQuery(search.items);
  const sets = compactQuery(search.sets);
  return {
    ...(search.view === "sets" ? { view: search.view } : {}),
    ...(search.layout ? { layout: search.layout } : {}),
    ...(Object.keys(items).length > 0 ? { items } : {}),
    ...(Object.keys(sets).length > 0 ? { sets } : {}),
  };
}

export const compactFurnitureSearchMiddleware: SearchMiddleware<FurnitureSearch> = ({
  search,
  next,
}) => {
  const result = next(search);
  const { view: _view, layout: _layout, items: _items, sets: _sets, ...other } = result;
  // 路由中间件返回序列化表示，校验时恢复必需的默认值。
  return { ...other, ...compactFurnitureSearch(result) } as FurnitureSearch;
};
