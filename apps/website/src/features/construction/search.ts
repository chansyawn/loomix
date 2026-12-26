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
import { seasonFilter, seasonValues } from "@/features/seasons/filter";
import { filterList, idList, missing, rarityList } from "@/features/omnidex/filters/search-fields";
import { rarityNames } from "@/features/omnidex/display/rarity";
import { searchTerm } from "@/features/wiki-pages/list-page/search";
import { recordSort, sortRecords } from "@/features/wiki-pages/list-page/sort";
import type { NeighborDirectory } from "@/features/neighbors/data";
import type { Pattern, LucaFruit } from "./data";

const query = z.object({
  q: searchTerm,
  sort: recordSort.schema,
  rarities: rarityList,
  positions: filterList(/^(grass|coast|river|cliff|sky)$/),
  sources: filterList(/^(neighbor|tree|galaxy|wonder)$/),
  themeSeasons: idList,
  shops: filterList(/^[a-zA-Z]+$/, missing),
});
export function emptyQuery() {
  return query.parse({});
}
export const constructionSearch = query
  .extend({
    layout: layoutParam,
    view: z.enum(["roads", "decalGroups", "lucaFruits"]).catch("roads").default("roads"),
  })
  .transform((search): typeof search =>
    search.view === "lucaFruits"
      ? { ...search, shops: [] }
      : { ...search, positions: [], sources: [], themeSeasons: [] },
  );
export type ConstructionSearch = z.output<typeof constructionSearch>;
export const constructionMiddleware = stripSearchParams<ConstructionSearch>(
  constructionSearch.parse({}),
);

export const fruitSource = {
  neighbor: m.neighbor_keepsakes,
  tree: m.luca_tree,
  galaxy: m.visit_galaxy,
  wonder: m.wonder_keepsakes,
};
export function queryFruits(
  entries: LucaFruit[],
  search: ConstructionSearch,
  neighbors?: NeighborDirectory,
) {
  type Key = "positions" | "sources" | "themeSeasons" | "rarities";
  const positions = new Map(entries.map((entry) => [entry.position, entry.positionName]));
  const sources = new Set(entries.map((entry) => entry.source));
  const groups: FilterGroup<Key>[] = [
    {
      key: "positions",
      label: m.fruit_position(),
      options: Array.from(positions, ([value, label]) => ({ value, label })),
    },
    seasonFilter(entries),
    {
      key: "sources",
      label: m.acquisition(),
      options: Array.from(sources, (value) => ({ value, label: fruitSource[value]() })),
    },
    {
      key: "rarities",
      label: m.rarity(),
      options: choiceOptions(
        entries.map((entry) =>
          entry.rarity === null
            ? null
            : [{ value: String(entry.rarity), label: rarityNames[entry.rarity]() }],
        ),
        missing,
      ),
    },
  ];
  const query = resolveFilterQuery(groups, search);
  const matches = createNameMatcher(query.q);
  const counter = createFilterCounter<Key>(query);
  const rows = entries.flatMap((entry) => {
    const neighbor = entry.neighborId === null ? undefined : neighbors?.[entry.neighborId];
    if (
      !matches(entry) &&
      !matches(entry.positionName) &&
      !matches(fruitSource[entry.source]()) &&
      !(neighbor && matches(neighbor))
    )
      return [];
    if (
      !counter.matches({
        positions: [entry.position],
        sources: [entry.source],
        themeSeasons: seasonValues(entry),
        rarities: [entry.rarity === null ? missing : String(entry.rarity)],
      })
    )
      return [];
    return [{ ...entry, neighbor }];
  });
  sortRecords(rows, query.sort);
  return { query, rows, total: rows.length, groups: counter.groups(groups) };
}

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
