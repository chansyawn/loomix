import { seasonFilter, seasonValues } from "@/features/seasons/filter";
import { sortRecords } from "@/features/wiki-pages/list-page/sort";
import { m } from "@/paraglide/messages.js";
import { classificationOptions } from "@/features/omnidex/filters/tag-options";
import { facetOptions } from "@/features/omnidex/data/tag-facets";
import { createFilterCounter } from "@/features/omnidex/filters/filter-counts";
import {
  choiceOptions,
  filterValues,
  resolveFilterQuery,
} from "@/features/omnidex/filters/filter-types";
import { createNameMatcher } from "@/features/name-search/matcher";
import { indexMembership } from "@/features/omnidex/data/membership";
import type { FilterGroup } from "@/features/omnidex/filters/filter-panel";
import { rarityNames } from "@/features/omnidex/display/rarity";
import type { ClothingData } from "./data";
import { filterKeys, missing, ungrouped } from "./search";
import type { FilterKey, View, ViewQuery } from "./search";

function categoryOptions(data: ClothingData, view: Exclude<View, "outfits" | "toolSkins">) {
  if (view === "items" || view === "appearances") return classificationOptions(data[view]);
  return facetOptions(
    data.neighborOutfit.flatMap(({ slotId, slotName }) =>
      slotName && (data.publicSlotIds?.includes(slotId) ?? true)
        ? [{ value: String(slotId), label: slotName }]
        : [],
    ),
  );
}

export function filterGroups(data: ClothingData, view: View): FilterGroup<FilterKey>[] {
  const groups: FilterGroup<FilterKey>[] = [];
  if (view !== "outfits" && view !== "toolSkins")
    groups.push({
      key: "categories",
      label: view === "neighborOutfit" ? m.outfit_slot() : m.category(),
      options: categoryOptions(data, view),
    });
  groups.push({
    key: "rarities",
    label: m.rarity(),
    options: rarityNames
      .map((label, value) => ({ value: String(value), label: label() }))
      .concat(
        data[view].some((row) => row.rarity === null)
          ? [{ value: missing, label: m.missing() }]
          : [],
      ),
  });
  if (view === "items" || view === "toolSkins") groups.push(seasonFilter(data[view]));
  if (view === "items") {
    groups.push({
      key: "outfits",
      label: m.belongs_to_outfit(),
      options: data.outfits
        .map((set) => ({ value: String(set.id), label: set.name }))
        .concat([{ value: ungrouped, label: m.label_ungrouped_outfit() }]),
    });
    for (const [key, field, label] of [
      ["colors", "colors", m.color()],
      ["materialTagIds", "materialTags", m.material()],
      ["styles", "styles", m.style()],
    ] as const)
      groups.push({
        key,
        label,
        options: choiceOptions(
          data.items.map((row) => row[field]),
          missing,
        ),
      });
  }
  return groups;
}
export function queryClothing(data: ClothingData, view: View, search: ViewQuery) {
  const memberships =
    view === "items" ? indexMembership(data.outfits, (set) => set.componentIds) : null;
  const groups = filterGroups(data, view);
  const query = resolveFilterQuery(groups, search);
  const matchesName = createNameMatcher(query.q);
  const counter = createFilterCounter<FilterKey>(query);
  const rows = data[view].filter((row) => {
    if (!matchesName(row)) return false;
    const rarities = [row.rarity === null ? missing : String(row.rarity)];
    if (view === "toolSkins" || !("classificationTags" in row || "slotId" in row))
      return counter.matches({ rarities, themeSeasons: seasonValues(row) });
    const categories =
      "slotId" in row ? [String(row.slotId)] : row.classificationTags.map((tag) => tag.value);
    if (view !== "items" || !("styles" in row)) return counter.matches({ rarities, categories });
    return counter.matches({
      rarities,
      themeSeasons: seasonValues(row),
      categories,
      outfits: memberships?.get(row.id)?.map((set) => String(set.id)) ?? [ungrouped],
      colors: filterValues(row.colors, missing),
      materialTagIds: filterValues(row.materialTags, missing),
      styles: filterValues(row.styles, missing),
    });
  });
  sortRecords(rows, query.sort, {
    members: (row) => ("componentIds" in row ? row.componentIds?.length : null),
  });
  return { query, rows, total: rows.length, groups: counter.groups(groups, filterKeys) };
}
