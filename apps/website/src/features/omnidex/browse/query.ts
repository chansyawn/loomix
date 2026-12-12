import { m } from "@/paraglide/messages.js";
import { getLocale } from "@/paraglide/runtime.js";
import { createNameMatcher } from "@/features/name-search/matcher";
import type { FilterGroup } from "../filter-types";
import { rarityNames } from "@/features/omnidex/rarity";
import type { OmnidexQuery, FilterKey } from "./search";
import type { OmnidexBrowse } from "./data";

const intersects = (selected: string[], values: string[]) =>
  !selected.length || values.some((value) => selected.includes(value));
export function queryOmnidex(data: OmnidexBrowse, query: OmnidexQuery) {
  const matchesName = createNameMatcher(query.q);
  const rows = data.rows.filter(
    (row) =>
      matchesName(row.name) &&
      intersects(query.rarities, [row.rarity === null ? "__missing" : String(row.rarity)]) &&
      data.tags.matches(row.id, query.tags, query.tagMode),
  );
  if (query.sort !== "original")
    rows.sort((a, b) => {
      const direction = query.sort.endsWith("desc") ? -1 : 1;
      if (query.sort.startsWith("name"))
        return direction * a.name.localeCompare(b.name, getLocale()) || a.id - b.id;
      if (a.rarity === null) return b.rarity === null ? a.id - b.id : 1;
      if (b.rarity === null) return -1;
      return direction * (a.rarity - b.rarity) || a.id - b.id;
    });
  else rows.sort((a, b) => a.id - b.id);
  return { rows, total: rows.length };
}
export function filterGroups(data: OmnidexBrowse): FilterGroup<FilterKey>[] {
  return [
    {
      key: "tags",
      label: m.tag(),
      tree: true,
      selectionMode: "independent",
      description: m.tag_match_hint(),
      options: data.tags.options(),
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
  ];
}
