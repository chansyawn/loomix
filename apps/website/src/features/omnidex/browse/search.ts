import { layoutParam } from "@/features/wiki-pages/list-page/layout";
import { stripSearchParams } from "@tanstack/react-router";
import { searchTerm } from "@/features/wiki-pages/list-page/search";
import { z } from "zod";
import { defineSort } from "@/features/wiki-pages/list-page/sort";
import { itemKindLabels } from "./kinds";
import { rarityList } from "../filters/search-fields";
const browseSort = defineSort("name", "kind", "rarity");
export const sortOptions = browseSort.options;
export const filterKeys = ["kinds", "rarities", "tags"] as const;
export type FilterKey = (typeof filterKeys)[number];
export const omnidexSearchSchema = z.object({
  layout: layoutParam,
  q: searchTerm,
  sort: browseSort.schema,
  kinds: z
    .array(z.string())
    .catch([])
    .transform((values) => [
      ...new Set(values.filter((value) => Object.hasOwn(itemKindLabels, value))),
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
export const emptyQuery = () => omnidexSearchSchema.parse({});
export type OmnidexSearch = z.output<typeof omnidexSearchSchema>;
export type OmnidexQuery = OmnidexSearch;
export function omnidexSearchForTag(id: number) {
  return omnidexSearchSchema.parse({ tags: [String(id)] });
}
export const omnidexSearchMiddleware = stripSearchParams<OmnidexSearch>(
  omnidexSearchSchema.parse({}),
);
