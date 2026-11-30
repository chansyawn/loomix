import type { ClientIconRecords, ClientIconSlot } from "../extraction/client-icons/model.ts";

export function conceptIconIndex(records: ClientIconRecords) {
  const icons: Record<string, string> = {};
  const ambiguous = new Set<string>();
  function add(key: string, slot: ClientIconSlot) {
    if (!slot.image || ambiguous.has(key)) return;
    if (icons[key] && icons[key] !== slot.image.object) {
      ambiguous.add(key);
      delete icons[key];
      return;
    }
    icons[key] = slot.image.object;
  }
  for (const { groupId, id, name, icon } of records.omnidexTabs) {
    add(`tab:${groupId}:${id}`, icon);
    if (name) add(`tab:${groupId}:${name}`, icon);
  }
  for (const {
    id,
    category,
    subcategory,
    categoryIcon,
    subcategoryIcon,
  } of records.furnitureCategories) {
    add(`furnitureCategory:${id}`, categoryIcon);
    add(`furnitureSubcategory:${id}`, subcategoryIcon);
    if (!category) continue;
    add(`furniture:${category}`, categoryIcon);
    if (subcategory) add(`furniture:${category}·${subcategory}`, subcategoryIcon);
  }
  for (const group of [
    "cookware",
    "difficulties",
    "effects",
    "habits",
    "clothingParts",
    "giftPreferences",
  ] as const)
    for (const { id, name, icon } of records[group]) {
      if (group === "effects") add(`effects:${id}`, icon);
      if (name) add(`${group}:${group === "habits" ? name.replace(/出没$/, "") : name}`, icon);
    }
  return icons;
}
