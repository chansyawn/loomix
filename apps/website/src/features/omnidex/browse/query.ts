import { m } from "@/paraglide/messages.js";
import { getLocale } from "@/paraglide/runtime.js";
import { createNameMatcher } from "@/features/name-search/matcher";
import type { FilterGroup } from "../filter-types";
import { qualityNames } from "@/features/omnidex/quality";
import type { CatalogQuery, FilterKey } from "./search";
import type { CatalogBrowse } from "./data";

const intersects = (selected: string[], values: string[]) =>
  !selected.length || values.some((value) => selected.includes(value));
export function queryCatalog(data: CatalogBrowse, query: CatalogQuery) {
  const matchesName = createNameMatcher(query.q);
  const rows = data.rows.filter(
    (row) =>
      matchesName(row.name) &&
      intersects(query.qualities, [row.quality === null ? "__missing" : String(row.quality)]) &&
      data.tags.matches(row.id, query.tags, query.tagMode),
  );
  if (query.sort !== "original")
    rows.sort((a, b) => {
      const direction = query.sort.endsWith("desc") ? -1 : 1;
      if (query.sort.startsWith("name"))
        return direction * a.name.localeCompare(b.name, getLocale()) || a.id - b.id;
      if (a.quality === null) return b.quality === null ? a.id - b.id : 1;
      if (b.quality === null) return -1;
      return direction * (a.quality - b.quality) || a.id - b.id;
    });
  else rows.sort((a, b) => a.id - b.id);
  return { rows, total: rows.length };
}
export function filterGroups(data: CatalogBrowse): FilterGroup<FilterKey>[] {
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
      key: "qualities",
      label: m.quality(),
      options: [
        ...qualityNames.map((label, id) => ({ value: String(id), label: label() })),
        ...(data.rows.some((row) => row.quality === null)
          ? [{ value: "__missing", label: m.missing() }]
          : []),
      ],
    },
  ];
}
