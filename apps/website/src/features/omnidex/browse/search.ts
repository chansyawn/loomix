import { z } from "zod";
import type { SearchMiddleware } from "@tanstack/react-router";
import { listLayoutSchema } from "@/features/wiki-pages/list-page/layout";
import { defineSort } from "../sort";
import { categoryNames } from "../category";
import { rarityList } from "../search-fields";
const browseSort = defineSort("name", "category", "rarity");
export const sortOptions = browseSort.options;
export const filterKeys = ["categories", "rarities", "tags"] as const;
export type FilterKey = (typeof filterKeys)[number];
const querySchema = z.object({
  q: z.string().catch("").default(""),
  sort: browseSort.schema,
  categories: z
    .array(z.string())
    .catch([])
    .transform((values) => [
      ...new Set(values.filter((value) => Object.hasOwn(categoryNames, value))),
    ])
    .default([]),
  rarities: rarityList,
  tags: z
    .array(z.string())
    .catch([])
    .transform((values) =>
      [...new Set(values)].filter(
        (value) => /^[1-9]\d*$/.test(value) && Number.isSafeInteger(Number(value)),
      ),
    )
    .default([]),
  tagMode: z.enum(["and", "or"]).catch("and").default("and"),
});
export const emptyQuery = () => querySchema.parse({});
export const omnidexSearchSchema = z.object({
  layout: listLayoutSchema,
  items: querySchema.prefault({}).catch(emptyQuery),
});
export type OmnidexSearch = z.output<typeof omnidexSearchSchema>;
export type OmnidexQuery = OmnidexSearch["items"];
export function omnidexSearchForTag(id: number): OmnidexSearch {
  return omnidexSearchSchema.parse({ items: { tags: [String(id)] } });
}
export function compactOmnidexSearch(input: z.input<typeof omnidexSearchSchema>) {
  const search = omnidexSearchSchema.parse(input),
    query: Partial<OmnidexQuery> = {};
  if (search.items.q) query.q = search.items.q;
  if (search.items.sort !== "original") query.sort = search.items.sort;
  if (search.items.tagMode !== "and") query.tagMode = search.items.tagMode;
  for (const key of filterKeys) if (search.items[key].length) query[key] = search.items[key];
  return {
    ...(search.layout ? { layout: search.layout } : {}),
    ...(Object.keys(query).length ? { items: query } : {}),
  };
}
export const compactOmnidexSearchMiddleware: SearchMiddleware<OmnidexSearch> = ({
  search,
  next,
}) => {
  const result = next(search);
  const { items: _items, layout: _layout, ...other } = result;
  return { ...other, ...compactOmnidexSearch(result) } as OmnidexSearch;
};
