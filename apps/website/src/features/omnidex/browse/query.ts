import { categoryNames } from "../category";
import { sortRecords } from "@/features/omnidex/sort";
import { m } from "@/paraglide/messages.js";
import { createNameMatcher } from "@/features/name-search/matcher";
import type { FilterGroup } from "../filter-types";
import { createFilterCounter } from "../filter-counts";
import { rarityNames } from "@/features/omnidex/rarity";
import type { OmnidexQuery, FilterKey } from "./search";
import type { OmnidexBrowse } from "./data";

export function queryOmnidex(data: OmnidexBrowse, query: OmnidexQuery) {
  const matchesName = createNameMatcher(query.q);
  const counter = createFilterCounter<FilterKey>(
    {
      categories: query.categories,
      rarities: query.rarities,
      tags: data.tags.acceptSelection(query.tags),
    },
    query.tagMode === "and" ? "tags" : undefined,
  );
  const rows = data.rows.filter(
    (row) =>
      matchesName(row.name) &&
      counter.matches({
        categories: [row.category],
        rarities: [row.rarity === null ? "__missing" : String(row.rarity)],
        tags: data.tags.data.ancestryByRecord.get(row.id) ?? [],
      }),
  );
  sortRecords(rows, query.sort, { category: (row) => categoryNames[row.category] });
  return { rows, total: rows.length, groups: counter.groups(filterGroups(data)) };
}
export function filterGroups(data: OmnidexBrowse): FilterGroup<FilterKey>[] {
  return [
    {
      key: "categories",
      label: m.category(),
      options: [...new Set(data.rows.map((row) => row.category))].map((value) => ({
        value,
        label: categoryNames[value],
      })),
    },
    {
      key: "rarities",
      label: m.rarity(),
      options: [
        ...rarityNames.map((label, id) => ({ value: String(id), label: label() })),
        ...(data.rows.some((row) => row.rarity === null)
          ? [{ value: "__missing", label: m.missing() }]
          : []),
      ],
    },
    {
      key: "tags",
      label: m.tag(),
      tree: true,
      selectionMode: "independent",
      description: m.tag_match_hint(),
      options: data.tags.options(),
    },
  ];
}
