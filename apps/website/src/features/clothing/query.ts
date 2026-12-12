import { m } from "@/paraglide/messages.js";
import { facetOptions, matchesFacet } from "@/features/omnidex/data/tag-facets";
import { getLocale } from "@/paraglide/runtime.js";
import { choiceOptions, filterValues, withOptionIcons } from "@/features/omnidex/filter-types";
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
      options: withOptionIcons(
        categoryOptions(data, view),
        view === "neighborOutfit" ? undefined : data.partIcons,
      ),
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
function matches(selected: string[], values: string[]): boolean {
  return selected.length === 0 || selected.some((value) => values.includes(value));
}
export function queryClothing(data: ClothingData, view: View, query: ViewQuery) {
  const memberships =
    view === "items" ? indexMembership(data.outfits, (set) => set.componentIds) : null;
  const matchesName = createNameMatcher(query.q);
  const options = categoryOptions(data, view);
  const rows = data[view].filter((row) => {
    if (
      !matchesName(row.name) ||
      !matches(query.rarities, [row.rarity === null ? missing : String(row.rarity)])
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
      matches(query.materialTagIds, filterValues(row.materialTags, missing)) &&
      matches(query.styles, filterValues(row.styles, missing))
    );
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
  return { rows, total: rows.length };
}
