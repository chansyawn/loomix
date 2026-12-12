import { m } from "@/paraglide/messages.js";
import { facetOptions } from "@/features/omnidex/data/tag-facets";
import { acceptedValues, createFilterCounter } from "@/features/omnidex/filter-counts";
import { getLocale } from "@/paraglide/runtime.js";
import { choiceOptions, filterValues } from "@/features/omnidex/filter-types";
import { createNameMatcher } from "@/features/name-search/matcher";
import { indexMembership } from "@/features/omnidex/data/membership";
import type { FilterGroup } from "@/features/omnidex/filter-panel";
import { rarityNames } from "@/features/omnidex/rarity";
import type { ClothingData } from "./data";
import { missing, ungrouped } from "./search";
import type { FilterKey, View, ViewQuery } from "./search";

function categoryOptions(data: ClothingData, view: View) {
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
export function queryClothing(data: ClothingData, view: View, query: ViewQuery) {
  const memberships =
    view === "items" ? indexMembership(data.outfits, (set) => set.componentIds) : null;
  const matchesName = createNameMatcher(query.q);
  const groups = filterGroups(data, view);
  const counter = createFilterCounter<FilterKey>({
    ...query,
    categories: acceptedValues(
      query.categories,
      groups.find((group) => group.key === "categories")?.options ?? [],
    ),
  });
  const rows = data[view].filter((row) => {
    if (!matchesName(row.name)) return false;
    const rarities = [row.rarity === null ? missing : String(row.rarity)];
    if (view === "toolSkins" || !("classificationTags" in row || "slotId" in row))
      return counter.matches({ rarities });
    const categories =
      "slotId" in row ? [String(row.slotId)] : row.classificationTags.map((tag) => tag.value);
    if (view !== "items" || !("styles" in row)) return counter.matches({ rarities, categories });
    return counter.matches({
      rarities,
      categories,
      outfits: memberships?.get(row.id)?.map((set) => String(set.id)) ?? [ungrouped],
      colors: filterValues(row.colors, missing),
      materialTagIds: filterValues(row.materialTags, missing),
      styles: filterValues(row.styles, missing),
    });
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
  return { rows, total: rows.length, groups: counter.groups(groups) };
}
