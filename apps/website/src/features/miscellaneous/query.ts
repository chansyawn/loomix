import { seasonFilter, seasonValues } from "@/features/seasons/filter";
import { sortRecords } from "@/features/wiki-pages/list-page/sort";
import { m } from "@/paraglide/messages.js";
import { createFilterCounter } from "@/features/omnidex/filters/filter-counts";
import { resolveFilterQuery } from "@/features/omnidex/filters/filter-types";
import type { FilterGroup as ListFilterGroup } from "@/features/omnidex/filters/filter-panel";
import { rarityNames } from "@/features/omnidex/display/rarity";
import { createNameMatcher } from "@/features/name-search/matcher";
import type { MiscellaneousData } from "./data";
import { missing } from "./search";
import type { MiscellaneousQuery } from "./search";

export type FilterGroup = ListFilterGroup<"rarities" | "themeSeasons">;

export function filterGroups(data: MiscellaneousData): FilterGroup[] {
  return [
    {
      key: "rarities",
      label: m.rarity(),
      options: rarityNames
        .map((label, value) => ({ value: String(value), label: label() }))
        .concat(
          data.some((item) => item.rarity === null) ? [{ value: missing, label: m.missing() }] : [],
        ),
    },
    seasonFilter(data),
  ];
}

export function queryMiscellaneous(data: MiscellaneousData, search: MiscellaneousQuery) {
  const groups = filterGroups(data);
  const query = resolveFilterQuery(groups, search);
  const matchesName = createNameMatcher(query.q);
  const counter = createFilterCounter<"rarities" | "themeSeasons">(query);
  const rows = data.filter((item) => {
    const rarity = item.rarity === null ? missing : String(item.rarity);
    return (
      matchesName(item) && counter.matches({ rarities: [rarity], themeSeasons: seasonValues(item) })
    );
  });

  sortRecords(rows, query.sort, {});

  return { query, rows, total: rows.length, groups: counter.groups(groups) };
}
