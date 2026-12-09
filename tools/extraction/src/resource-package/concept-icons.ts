import type { ConceptIcons } from "@loomix/schema/assets";
import type { ClientIconRecords, ClientIconSlot } from "../extraction/client-icons/model.ts";
function image(slot: Pick<ClientIconSlot, "image">) {
  return slot.image ? { assetId: slot.image.object, variant: "concept-icon" as const } : null;
}
function entry({
  id,
  name,
  icon,
}: Pick<ClientIconRecords["effects"][number], "id" | "name"> & {
  icon: Pick<ClientIconSlot, "image">;
}) {
  return { id, name, image: image(icon) };
}
export function conceptIconIndex(records: ClientIconRecords): ConceptIcons {
  return {
    effects: records.effects.map(entry),
    cookware: records.cookware.map(entry),
    difficulties: records.difficulties.map(entry),
    habits: records.habits.map(entry),
    giftPreferences: records.giftPreferences.map(entry),
    dressUpParts: records.dressUpParts.map(entry),
    fertilizer: records.fertilizer.map(entry),
    omnidexTabs: records.omnidexTabs.map((row) => ({ ...entry(row), groupId: row.groupId })),
    furnitureCategories: records.furnitureCategories.map(
      ({ id, category, subcategory, categoryIcon, subcategoryIcon }) => ({
        id,
        category,
        subcategory,
        categoryImage: image(categoryIcon),
        subcategoryImage: image(subcategoryIcon),
      }),
    ),
  };
}
