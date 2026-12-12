import { z } from "zod";
import type { SearchMiddleware } from "@tanstack/react-router";
import { listLayoutSchema } from "@/features/wiki-pages/list-page/layout";
export { sortOptions } from "../search-fields";
export const filterKeys = ["tags", "rarities"] as const;
export type FilterKey = (typeof filterKeys)[number];
const querySchema = z.object({
  q: z.string().catch("").default(""),
  sort: z
    .enum(["original", "name-asc", "name-desc", "rarity-asc", "rarity-desc"])
    .catch("original")
    .default("original"),
  rarities: z
    .array(z.string())
    .catch([])
    .transform((values) => [...new Set(values)])
    .default([]),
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
