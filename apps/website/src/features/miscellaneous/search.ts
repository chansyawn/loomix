import { recordSort } from "@/features/omnidex/sort";
import { rarityList } from "@/features/omnidex/search-fields";
export { missing } from "@/features/omnidex/search-fields";
import type { SearchMiddleware } from "@tanstack/react-router";
import { z } from "zod";
import { listLayoutSchema } from "@/features/wiki-pages/list-page/layout";

export const sortOptions = recordSort.options;
const itemQuerySchema = z.object({
  q: z.string().catch("").default(""),
  sort: recordSort.schema,
  rarities: rarityList,
});

export type MiscellaneousQuery = z.output<typeof itemQuerySchema>;
export type MiscellaneousSearchInput = z.input<typeof miscellaneousSearchSchema>;
export type MiscellaneousSearch = z.output<typeof miscellaneousSearchSchema>;

export function emptyQuery(): MiscellaneousQuery {
  return itemQuerySchema.parse({});
}

export const miscellaneousSearchSchema = z.object({
  layout: listLayoutSchema,
  tab: z.enum(["items", "utilities"]).catch("items").default("items"),
  items: itemQuerySchema.prefault({}).catch(emptyQuery),
  utilities: itemQuerySchema.prefault({}).catch(emptyQuery),
});

function compactQuery(query: MiscellaneousQuery): Partial<MiscellaneousQuery> {
  const result: Partial<MiscellaneousQuery> = {};
  if (query.q !== "") result.q = query.q;
  if (query.sort !== "original") result.sort = query.sort;
  if (query.rarities.length > 0) result.rarities = query.rarities;
  return result;
}

export function compactMiscellaneousSearch(
  input: MiscellaneousSearchInput,
): MiscellaneousSearchInput {
  const search = miscellaneousSearchSchema.parse(input);
  const items = compactQuery(search.items);
  const utilities = compactQuery(search.utilities);
  return {
    ...(search.layout ? { layout: search.layout } : {}),
    ...(search.tab !== "items" ? { tab: search.tab } : {}),
    ...(Object.keys(items).length > 0 ? { items } : {}),
    ...(Object.keys(utilities).length > 0 ? { utilities } : {}),
  };
}

export const compactMiscellaneousSearchMiddleware: SearchMiddleware<MiscellaneousSearch> = ({
  search,
  next,
}) => {
  const result = next(search);
  const { layout: _layout, tab: _tab, items: _items, utilities: _utilities, ...other } = result;
  return { ...other, ...compactMiscellaneousSearch(result) } as MiscellaneousSearch;
};
