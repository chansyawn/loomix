import { itemKindLabels } from "./kinds";
import { sortRecords } from "@/features/wiki-pages/list-page/sort";
import { m } from "@/paraglide/messages.js";
import { createNameMatcher } from "@/features/name-search/matcher";
import type { FilterGroup } from "../filters/filter-types";
import { createFilterCounter } from "../filters/filter-counts";
import { rarityNames } from "../display/rarity";
import type { OmnidexQuery, FilterKey } from "./search";
import type { OmnidexBrowse } from "./data";

export function queryOmnidex(data: OmnidexBrowse, query: OmnidexQuery) {
  const matchesName = createNameMatcher(query.q);
  const counter = createFilterCounter<FilterKey>(
    {
      kinds: query.kinds,
      rarities: query.rarities,
      tags: data.tags.acceptSelection(query.tags),
    },
    query.tagMode === "and" ? "tags" : undefined,
  );
  const rows = data.rows.filter(
    (row) =>
      matchesName(row) &&
      counter.matches({
        kinds: [row.kind],
        rarities: [row.rarity === null ? "__missing" : String(row.rarity)],
        tags: data.tags.data.ancestryByRecord.get(row.id) ?? [],
      }),
  );
  sortRecords(rows, query.sort, { kind: (row) => itemKindLabels[row.kind]() });
  return {
    rows,
    total: rows.length,
    groups: counter.groups(filterGroups(data), undefined, ["kinds"]),
  };
}
export function filterGroups(data: OmnidexBrowse): FilterGroup<FilterKey>[] {
  const kinds = new Set<string>(data.rows.map((row) => row.kind));
  return [
    {
      key: "kinds",
      label: m.type(),
      options: Object.entries(itemKindLabels).flatMap(([value, label]) =>
        kinds.has(value) ? [{ value, label: label() }] : [],
      ),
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
