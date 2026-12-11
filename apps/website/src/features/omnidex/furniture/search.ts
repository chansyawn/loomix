import { m } from "@/paraglide/messages.js";
import type { SearchMiddleware } from "@tanstack/react-router";
import { z } from "zod";
import { listLayoutSchema } from "@/features/wiki-pages/list-page/layout";

export const categories = ["起居", "装饰物", "功能家具", "硬装", "绿植", "户外布设", "其他"];
export const missing = "__missing";
export const ungrouped = "__ungrouped";
export const sortOptions = () => ({
  original: m.sort_original(),
  "name-asc": m.sort_name_asc(),
  "name-desc": m.sort_name_desc(),
  "quality-asc": m.sort_quality_asc(),
  "quality-desc": m.sort_quality_desc(),
});
const sortKeys = ["original", "name-asc", "name-desc", "quality-asc", "quality-desc"] as const;
export const filterKeys = [
  "categories",
  "types",
  "qualities",
  "sets",
  "colors",
  "materials",
] as const;
export type FilterKey = (typeof filterKeys)[number];

function strings(values: unknown[]): string[] {
  return [
    ...new Set(
      values.filter((value): value is string => typeof value === "string" && value.length > 0),
    ),
  ];
}

const stringList = z.array(z.unknown()).catch([]).transform(strings);
const viewQuerySchema = z.object({
  q: z.string().catch("").default(""),
  sort: z.enum(sortKeys).catch("original").default("original"),
  categories: stringList.default([]),
  types: stringList.default([]),
  qualities: stringList
    .transform((values) => values.filter((value) => value === missing || /^[0-4]$/.test(value)))
    .default([]),
  sets: stringList.default([]),
  colors: stringList.default([]),
  materials: stringList.default([]),
});

export type ViewQuery = z.output<typeof viewQuerySchema>;
export type Sort = ViewQuery["sort"];

export function emptyQuery(): ViewQuery {
  return viewQuerySchema.parse({});
}

const itemQuerySchema = viewQuerySchema
  .extend({
    category: z.string().catch("").default(""),
    categories: z.array(z.unknown()).optional().catch(undefined),
  })
  .transform(({ category, categories: selected, ...query }): ViewQuery => ({
    ...query,
    categories: strings(selected ?? [category]).filter((value) => categories.includes(value)),
  }));

const setQuerySchema = viewQuerySchema
  .pick({ q: true, sort: true, qualities: true })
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
