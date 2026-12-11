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
};
export const filterKeys = [
  "categories",
  "qualities",
  "outfits",
  "colors",
  "materials",
  "styles",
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
const base = z.object({
  q: z.string().catch("").default(""),
  sort: z
    .enum(["original", "name-asc", "name-desc", "quality-asc", "quality-desc"])
    .catch("original")
    .default("original"),
  qualities: stringList
    .transform((values) => values.filter((value) => value === missing || /^[0-4]$/.test(value)))
    .default([]),
});
const viewQuerySchema = base.extend({
  categories: stringList
    .transform((values) => values.filter((value) => /^[1-9]\d*$/.test(value)))
    .default([]),
  outfits: stringList.default([]),
  colors: stringList.default([]),
  materials: stringList.default([]),
  styles: stringList.default([]),
});
export type ViewQuery = z.output<typeof viewQuerySchema>;
export function emptyQuery(): ViewQuery {
  return viewQuerySchema.parse({});
}
const basicQuery = base.transform((query) => ({ ...emptyQuery(), ...query }));
const categorizedQuery = base
  .extend({ categories: stringList.default([]) })
  .transform((query) => ({ ...emptyQuery(), ...query }));
const views = ["items", "outfits", "appearances", "neighborOutfit", "toolSkins"] as const;
export const dressUpSearchSchema = z.object({
  layout: listLayoutSchema,
  view: z.enum(views).catch("items").default("items"),
  items: viewQuerySchema.prefault({}).catch(emptyQuery),
  outfits: basicQuery.prefault({}).catch(emptyQuery),
  appearances: categorizedQuery.prefault({}).catch(emptyQuery),
  neighborOutfit: categorizedQuery.prefault({}).catch(emptyQuery),
  toolSkins: basicQuery.prefault({}).catch(emptyQuery),
});
export type DressUpSearchInput = z.input<typeof dressUpSearchSchema>;
export type DressUpSearch = z.output<typeof dressUpSearchSchema>;
export type View = DressUpSearch["view"];
export function updateViewQuery(search: DressUpSearch, patch: Partial<ViewQuery>): DressUpSearch {
  return { ...search, [search.view]: { ...search[search.view], ...patch } };
}
function compactQuery(query: ViewQuery): Partial<ViewQuery> {
  const result: Partial<ViewQuery> = {};
  if (query.q !== "") result.q = query.q;
  if (query.sort !== "original") result.sort = query.sort;
  for (const key of filterKeys) if (query[key].length) result[key] = query[key];
  return result;
}
export function compactDressUpSearch(input: DressUpSearchInput): DressUpSearchInput {
  const search = dressUpSearchSchema.parse(input);
  return {
    ...(search.layout ? { layout: search.layout } : {}),
    ...(search.view !== "items" ? { view: search.view } : {}),
    ...Object.fromEntries(
      views.flatMap((view) => {
        const query = compactQuery(search[view]);
        return Object.keys(query).length ? [[view, query]] : [];
      }),
    ),
  };
}
export const compactDressUpSearchMiddleware: SearchMiddleware<DressUpSearch> = ({
  search,
  next,
}) => {
  const result = next(search);
  const {
    layout: _layout,
    view: _view,
    items: _items,
    outfits: _outfits,
    appearances: _appearances,
    neighborOutfit: _neighborOutfit,
    toolSkins: _toolSkins,
    ...other
  } = result;
  // 校验时从精简的 URL 表示中恢复必需的默认值。
  return { ...other, ...compactDressUpSearch(result) } as DressUpSearch;
};
