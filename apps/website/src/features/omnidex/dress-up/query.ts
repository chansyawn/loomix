import { facetOptions, matchesFacet } from "../data/tag-facets";
import { getLocale } from "@/paraglide/runtime.js";
import { filterValues } from "../filter-types";
import { createNameMatcher } from "@/features/name-search/matcher";
import { indexMembership } from "../data/membership";
import type { FilterGroup } from "@/features/omnidex/filter-panel";
import { qualityNames } from "@/features/omnidex/quality";
import type { DressUpData } from "./data";
import { missing, ungrouped } from "./search";
import type { FilterKey, View, ViewQuery } from "./search";

function options(values: (string | null)[]) {
  return [...new Set(values.map((value) => value ?? missing))]
    .sort((a, b) => (a === missing ? 1 : b === missing ? -1 : a.localeCompare(b, getLocale())))
    .map((value) => ({ value, label: value === missing ? "未提供" : value }));
}
function categoryOptions(data: DressUpData, view: View) {
  return facetOptions(
    data[view].flatMap((row) => {
      if ("slotId" in row)
        return row.slotName && (data.publicSlotIds?.includes(row.slotId) ?? true)
          ? [{ value: String(row.slotId), label: row.slotName }]
          : [];
      return "classificationTags" in row ? row.classificationTags : [];
    }),
  );
}

export function filterGroups(data: DressUpData, view: View): FilterGroup<FilterKey>[] {
  const groups: FilterGroup<FilterKey>[] = [];
  if (view !== "outfits" && view !== "toolSkins")
    groups.push({
      key: "categories",
      label: view === "neighborOutfit" ? "部位" : "分类",
      options: categoryOptions(data, view),
    });
  groups.push({
    key: "qualities",
    label: "品阶",
    options: qualityNames
      .map((label, value) => ({ value: String(value), label }))
      .concat(
        data[view].some((row) => row.quality === null) ? [{ value: missing, label: "未提供" }] : [],
      ),
  });
  if (view === "items") {
    groups.push({
      key: "outfits",
      label: "所属套装",
      options: data.outfits
        .map((set) => ({ value: String(set.id), label: set.name }))
        .concat([{ value: ungrouped, label: "未归入套装" }]),
    });
    for (const [key, label] of [
      ["colors", "颜色"],
      ["materials", "材质"],
      ["styles", "风格"],
    ] as const)
      groups.push({
        key,
        label,
        options: options(data.items.flatMap((row) => filterValues(row[key], missing))),
      });
  }
  return groups;
}
function matches(selected: string[], values: string[]): boolean {
  return selected.length === 0 || selected.some((value) => values.includes(value));
}
export function queryDressUp(data: DressUpData, view: View, query: ViewQuery) {
  const memberships =
    view === "items" ? indexMembership(data.outfits, (set) => set.componentIds) : null;
  const matchesName = createNameMatcher(query.q);
  const options = categoryOptions(data, view);
  const rows = data[view].filter((row) => {
    if (
      !matchesName(row.name) ||
      !matches(query.qualities, [row.quality === null ? missing : String(row.quality)])
    )
      return false;
    if (view === "toolSkins" || view === "outfits") return true;
    if (
      "slotId" in row &&
      !matches(
        query.categories.filter((value) => options.some((option) => option.value === value)),
        [String(row.slotId)],
      )
    )
      return false;
    if (
      "classificationTags" in row &&
      !matchesFacet(query.categories, options, row.classificationTags)
    )
      return false;
    if (view !== "items" || !("styles" in row)) return true;
    return (
      matches(
        query.outfits,
        memberships?.get(row.id)?.map((set) => String(set.id)) ?? [ungrouped],
      ) &&
      matches(query.colors, filterValues(row.colors, missing)) &&
      matches(query.materials, filterValues(row.materials, missing)) &&
      matches(query.styles, filterValues(row.styles, missing))
    );
  });
  if (query.sort !== "original")
    rows.sort((a, b) => {
      const direction = query.sort.endsWith("desc") ? -1 : 1;
      if (query.sort.startsWith("name"))
        return direction * a.name.localeCompare(b.name, getLocale());
      if (a.quality === null) return b.quality === null ? 0 : 1;
      if (b.quality === null) return -1;
      return direction * (a.quality - b.quality);
    });
  return { rows, total: rows.length };
}
