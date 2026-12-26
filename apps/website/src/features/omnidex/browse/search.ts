import { layoutParam } from "@/features/wiki-pages/list-page/layout";
import { stripSearchParams } from "@tanstack/react-router";
import { searchTerm } from "@/features/wiki-pages/list-page/search";
import { z } from "zod";
import { defineSort } from "@/features/wiki-pages/list-page/sort";
import { rewardCategoryLabels } from "../rewards/labels";
import { collectionLabels } from "../collection-labels";
import type { OmnidexTab } from "../list-navigation";
import { itemKindLabels } from "./kinds";
import { filterList, idList, rarityList } from "../filters/search-fields";
const browseSort = defineSort("name", "kind", "rarity");
export const sortOptions = browseSort.options;
export const filterKeys = ["kinds", "rarities", "themeSeasons", "tags"] as const;
export type FilterKey = (typeof filterKeys)[number];
const omnidexSearchFields = z.object({
  view: z.enum(["items", "rewards"]).catch("items").default("items"),
  scope: z.enum(["collections", "categories"]).catch("collections").default("collections"),
  memberKinds: filterList((value) => Object.hasOwn(collectionLabels, value)),
  rewardIds: idList,
  categories: filterList(
    (value) => Object.hasOwn(rewardCategoryLabels, value) || /^season-[1-9]\d*$/.test(value),
  ),
  layout: layoutParam,
  q: searchTerm,
  sort: browseSort.schema,
  kinds: filterList((value) => Object.hasOwn(itemKindLabels, value)),
  rarities: rarityList,
  themeSeasons: idList,
  tags: idList,
  tagMode: z.enum(["and", "or"]).catch("and").default("and"),
});
export const emptyQuery = () => omnidexSearchFields.parse({});
export const omnidexSearchSchema = omnidexSearchFields.transform((input): typeof input => {
  if (input.view === "items")
    return { ...input, scope: "collections", memberKinds: [], categories: [], rewardIds: [] };
  const { view, scope, q } = input;
  return {
    ...emptyQuery(),
    view,
    scope,
    q,
    rewardIds: input.rewardIds,
    ...(scope === "collections"
      ? { memberKinds: input.memberKinds, themeSeasons: input.themeSeasons }
      : { categories: input.categories }),
  };
});
export type OmnidexSearch = z.output<typeof omnidexSearchSchema>;
export function omnidexTabSearch(tab: OmnidexTab, current: OmnidexSearch): OmnidexSearch {
  if (tab === "items") return emptyQuery();
  return {
    ...emptyQuery(),
    view: "rewards",
    scope: tab,
    q: current.view === "rewards" ? current.q : "",
    rewardIds: current.rewardIds,
  };
}
export function omnidexSearchForTag(id: number) {
  return omnidexSearchSchema.parse({ tags: [String(id)] });
}
export const omnidexSearchMiddleware = stripSearchParams<OmnidexSearch>(
  omnidexSearchSchema.parse({}),
);
