import type { Rarity } from "@loomix/schema/catalog";
import type { OmnidexCategory } from "../category";
import type { CardReference } from "../cards/data";

export interface OmnidexEntrySummary {
  id: number;
  name: string;
  image: string | null;
  description: string | null;
  rarity: Rarity | null;
}

export type IngredientItem = OmnidexEntrySummary & {
  omnidexCategory: OmnidexCategory;
  browsable?: boolean;
  card?: CardReference;
};

export type TaggedRecord = OmnidexEntrySummary & {
  classificationTags: { value: string; label: string }[];
};

export function imageSummary({
  id,
  name,
  image,
}: Pick<OmnidexEntrySummary, "id" | "name" | "image">) {
  return { id, name, image };
}

export function cardSummary(entry: Pick<OmnidexEntrySummary, "id" | "name" | "image" | "rarity">) {
  return { ...imageSummary(entry), rarity: entry.rarity };
}
