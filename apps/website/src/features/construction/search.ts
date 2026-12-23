import { layoutParam } from "@/features/wiki-pages/list-page/layout";
import { stripSearchParams } from "@tanstack/react-router";
import { z } from "zod";
import { m } from "@/paraglide/messages.js";
import { createNameMatcher } from "@/features/name-search/matcher";
import { createFilterCounter } from "@/features/omnidex/filters/filter-counts";
import {
  choiceOptions,
  filterValues,
  resolveFilterQuery,
  type FilterGroup,
} from "@/features/omnidex/filters/filter-types";
import { filterList, missing, rarityList } from "@/features/omnidex/filters/search-fields";
import { rarityNames } from "@/features/omnidex/display/rarity";
import { searchTerm } from "@/features/wiki-pages/list-page/search";
import { recordSort, sortRecords } from "@/features/wiki-pages/list-page/sort";
import type { Pattern } from "./data";

const query = z.object({
  q: searchTerm,
  sort: recordSort.schema,
  rarities: rarityList,
  shops: filterList(/^[a-zA-Z]+$/, missing),
});
export function emptyQuery() {
  return query.parse({});
}
export const constructionSearch = query.extend({
  layout: layoutParam,
  view: z.enum(["roads", "decalGroups"]).catch("roads").default("roads"),
});
export type ConstructionSearch = z.output<typeof constructionSearch>;
export const constructionMiddleware = stripSearchParams<ConstructionSearch>(
  constructionSearch.parse({}),
);

export function queryConstruction(entries: Pattern[], search: ConstructionSearch) {
  const matches = createNameMatcher(search.q);
  const shops = entries.map((entry) =>
    entry.shops.map((shop) => ({ value: shop.id, label: shop.name })),
  );
  const groups: FilterGroup<"rarities" | "shops">[] = [
    {
      key: "rarities",
      label: m.rarity(),
      options: [
        ...rarityNames.map((label, value) => ({ label: label(), value: String(value) })),
        ...(entries.some((entry) => entry.rarity === null)
          ? [{ label: m.missing(), value: missing }]
          : []),
      ],
    },
    { key: "shops", label: m.nav_shops(), options: choiceOptions(shops, missing) },
  ];
  const query = resolveFilterQuery(groups, search);
  const counter = createFilterCounter<"rarities" | "shops">(query);
  const rows = entries.flatMap((entry, index) => {
    const direct = matches(entry);
    const match = direct ? undefined : entry.decals.find(matches);
    if (!direct && !match) return [];
    if (
      !counter.matches({
        rarities: [entry.rarity === null ? missing : String(entry.rarity)],
        shops: filterValues(shops[index]!, missing),
      })
    )
      return [];
    return [{ ...entry, match }];
  });
  sortRecords(rows, search.sort);
  return { query, rows, groups: counter.groups(groups), total: rows.length };
}
