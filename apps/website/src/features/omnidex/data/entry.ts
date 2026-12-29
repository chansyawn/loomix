import type { SeasonTagged } from "@/features/seasons/relations";
import type { Rarity } from "@loomix/schema/catalog";
import type { OmnidexCategory } from "../category";
import type { TagOption } from "./tag-facets";
import type { CardReference } from "../cards/data";

export interface OmnidexEntrySummary extends SeasonTagged {
  id: number;
  name: string;
  aliases?: string[];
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
  classificationTags: TagOption[];
};

export type EntrySummary = Pick<
  OmnidexEntrySummary,
  "id" | "name" | "aliases" | "image" | "rarity"
>;

export function entrySummary({ id, name, aliases, image, rarity }: EntrySummary) {
  return { id, name, ...(aliases && { aliases }), image, rarity };
}
