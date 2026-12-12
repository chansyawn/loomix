import { m } from "@/paraglide/messages.js";
import { createFilterCounter } from "@/features/omnidex/filter-counts";
import { getLocale } from "@/paraglide/runtime.js";
import type { FilterGroup as ListFilterGroup } from "@/features/omnidex/filter-panel";
import { rarityNames } from "@/features/omnidex/rarity";
import { createNameMatcher } from "@/features/name-search/matcher";
import type { MiscellaneousData } from "./data";
import { missing } from "./search";
import type { MiscellaneousQuery } from "./search";

export type FilterGroup = ListFilterGroup<"rarities">;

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
  ];
}

export function queryMiscellaneous(data: MiscellaneousData, query: MiscellaneousQuery) {
  const matchesName = createNameMatcher(query.q);
  const counter = createFilterCounter<"rarities">(query);
  const rows = data.filter((item) => {
    const rarity = item.rarity === null ? missing : String(item.rarity);
    return matchesName(item.name) && counter.matches({ rarities: [rarity] });
  });

  if (query.sort !== "original")
    rows.sort((a, b) => {
      const direction = query.sort.endsWith("desc") ? -1 : 1;
      if (query.sort.startsWith("name"))
        return direction * a.name.localeCompare(b.name, getLocale());
      if (a.rarity === null) return b.rarity === null ? 0 : 1;
      if (b.rarity === null) return -1;
      return direction * (a.rarity - b.rarity);
    });

  return { rows, total: rows.length, groups: counter.groups(filterGroups(data)) };
}
