import { optionalIdList, membershipList, qualityList, idList, sortField } from "../search-fields";
export { missing, sortOptions, ungrouped } from "../search-fields";
import type { SearchMiddleware } from "@tanstack/react-router";
import { z } from "zod";
import { listLayoutSchema } from "@/features/wiki-pages/list-page/layout";

export const filterKeys = [
  "categories",
  "qualities",
  "outfits",
  "colors",
  "materials",
  "styles",
] as const;
export type FilterKey = (typeof filterKeys)[number];

const base = z.object({
  q: z.string().catch("").default(""),
  sort: sortField,
  qualities: qualityList,
});
const viewQuerySchema = base.extend({
  categories: idList,
  outfits: membershipList,
  colors: optionalIdList,
  materials: optionalIdList,
  styles: optionalIdList,
});
export type ViewQuery = z.output<typeof viewQuerySchema>;
export function emptyQuery(): ViewQuery {
  return viewQuerySchema.parse({});
}
const basicQuery = base.transform((query) => ({ ...emptyQuery(), ...query }));
const categorizedQuery = base
  .extend({ categories: idList })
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
