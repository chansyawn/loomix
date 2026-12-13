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

export type EntrySummary = Pick<OmnidexEntrySummary, "id" | "name" | "image" | "rarity">;

export function entrySummary({ id, name, image, rarity }: EntrySummary) {
  return { id, name, image, rarity };
}
