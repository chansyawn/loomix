import { defineSort, collectionSort } from "@/features/omnidex/sort";
import {
  missing,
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
  "categories",
  "regions",
  "habitats",
  "seasons",
  "times",
  "weather",
  "rarities",
  "series",
] as const;
export type FilterKey = (typeof filterKeys)[number];

const itemSort = defineSort("name", "rarity", "minSize", "maxSize");

export const sortOptions = (view: View) =>
  (view === "series" ? collectionSort : itemSort).options();
const viewQuerySchema = z.object({
  q: z.string().catch("").default(""),
  sort: itemSort.schema,
  rarities: rarityList,
  categories: idList,
  regions: filterList(/^Codex_Galaxy_\w+$/, missing),
  habitats: filterList(/^CHabitat_Habitat_\w+$/, missing),
  seasons: filterList(/^(Spring|Summer|Autumn|Winter|AllSeason)$/, missing),
  times: filterList(/^Codex_Time_(All|Day|Night)$/, missing),
  weather: filterList(/^WeatherMode_(All|Rain|Snow|Sunny)$/, missing),
  series: membershipList,
});
export type ViewQuery = z.output<typeof viewQuerySchema>;
export type Sort = ViewQuery["sort"];
export function emptyQuery(): ViewQuery {
  return viewQuerySchema.parse({});
}
const seriesQuerySchema = viewQuerySchema
  .pick({ q: true, sort: true, rarities: true })
  .extend({ sort: collectionSort.schema })
  .transform((query): ViewQuery => ({ ...emptyQuery(), ...query }));
export const creaturesSearchSchema = z.object({
  layout: listLayoutSchema,
  view: z.enum(["items", "series"]).catch("items").default("items"),
  items: viewQuerySchema.prefault({}).catch(emptyQuery),
  series: seriesQuerySchema.prefault({}).catch(emptyQuery),
});
export type CreaturesSearchInput = z.input<typeof creaturesSearchSchema>;
export type CreaturesSearch = z.output<typeof creaturesSearchSchema>;
export type View = CreaturesSearch["view"];
export function updateViewQuery(
  search: CreaturesSearch,
  patch: Partial<ViewQuery>,
): CreaturesSearch {
  return { ...search, [search.view]: { ...search[search.view], ...patch } };
}
function compactQuery(query: ViewQuery): Partial<ViewQuery> {
  const result: Partial<ViewQuery> = {};
  if (query.q !== "") result.q = query.q;
  if (query.sort !== "original") result.sort = query.sort;
  for (const key of filterKeys) if (query[key].length > 0) result[key] = query[key];
  return result;
}
export function compactCreaturesSearch(input: CreaturesSearchInput): CreaturesSearchInput {
  const search = creaturesSearchSchema.parse(input);
  const items = compactQuery(search.items);
  const series = compactQuery(search.series);
  return {
    ...(search.layout ? { layout: search.layout } : {}),
    ...(search.view === "series" ? { view: search.view } : {}),
    ...(Object.keys(items).length > 0 ? { items } : {}),
    ...(Object.keys(series).length > 0 ? { series } : {}),
  };
}
export const compactCreaturesSearchMiddleware: SearchMiddleware<CreaturesSearch> = ({
  search,
  next,
}) => {
  const result = next(search);
  const { layout: _layout, view: _view, items: _items, series: _series, ...other } = result;
  // 校验时恢复 URL 表示中省略的默认值。
  return { ...other, ...compactCreaturesSearch(result) } as CreaturesSearch;
};
