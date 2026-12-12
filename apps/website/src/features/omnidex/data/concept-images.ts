import type { ConceptIcons, ImageRef } from "@loomix/schema/assets";

export type ConceptImage = { file: string; tone: "original" | "monochrome" };
export type NamedImages = ReadonlyMap<string, ConceptImage | null>;
export type ConceptValue = { label: string; icon: ConceptImage | null };

export function optionImages(images: ReadonlyMap<number, ConceptImage | null>): NamedImages {
  return new Map([...images].map(([id, icon]) => [String(id), icon]));
}

export function conceptValues(
  labels: readonly { value: string; label: string }[] | null,
  images?: NamedImages,
): ConceptValue[] {
  return (labels ?? []).map(({ value, label }) => ({ label, icon: images?.get(value) ?? null }));
}

function recordIndex(
  entries: ConceptIcons["effects"],
  resolve: (ref: ImageRef | null) => string | null,
  tone: ConceptImage["tone"] = "monochrome",
  normalize = (name: string) => name,
) {
  const byId = new Map<number, ConceptImage | null>();
  const byName = new Map<string, ConceptImage | null>();
  const identities = new Map<string, string | null>();
  for (const entry of entries) {
    const file = resolve(entry.image);
    const icon = file ? { file, tone } : null;
    byId.set(entry.id, icon);
    if (!entry.name) continue;
    const name = normalize(entry.name);
    const identity = entry.image?.assetId ?? null;
    if (!identities.has(name)) {
      identities.set(name, identity);
      byName.set(name, icon);
    } else if (identities.get(name) !== identity) byName.set(name, null);
  }
  return { byId, byName };
}

export function indexConceptImages(
  records: ConceptIcons,
  resolve: (ref: ImageRef | null) => string | null,
) {
  const tabs = new Map(
    [...new Set(records.omnidexTabs.map((tab) => tab.groupId))].map((group) => [
      group,
      recordIndex(
        records.omnidexTabs.filter((tab) => tab.groupId === group),
        resolve,
      ),
    ]),
  );
  const furniture = records.furnitureCategories;
  return {
    tabs,
    furnitureCategories: recordIndex(
      furniture.map((row) => ({ id: row.id, name: row.category, image: row.categoryImage })),
      resolve,
    ),
    furnitureTypes: recordIndex(
      furniture.map((row) => ({
        id: row.id,
        name: row.category && row.subcategory ? `${row.category}·${row.subcategory}` : null,
        image: row.subcategoryImage,
      })),
      resolve,
    ),
    effects: recordIndex(records.effects, resolve),
    difficulties: recordIndex(records.difficulties, resolve),
    cookware: recordIndex(records.cookware, resolve, "original"),
    habits: recordIndex(records.habits, resolve, "original", (name) => name.replace(/出没$/, "")),
    clothingParts: recordIndex(records.clothingParts, resolve),
    giftPreferences: recordIndex(records.giftPreferences, resolve),
    fertilizer: recordIndex(records.fertilizer, resolve),
  };
}
export type ConceptImageIndex = ReturnType<typeof indexConceptImages>;
