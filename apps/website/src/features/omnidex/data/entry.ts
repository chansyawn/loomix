import type { Quality } from "@loomix/schema/catalog";
import type { CatalogCategory } from "../category";
import type { CardReference } from "../cards/data";

export interface CatalogEntrySummary {
  id: number;
  name: string;
  image: string | null;
  description: string | null;
  quality: Quality | null;
}

export type IngredientItem = CatalogEntrySummary & {
  catalogCategory: CatalogCategory;
  browsable?: boolean;
  card?: CardReference;
};

export type TaggedRecord = CatalogEntrySummary & {
  classificationTags: { value: string; label: string }[];
};

export function imageSummary({
  id,
  name,
  image,
}: Pick<CatalogEntrySummary, "id" | "name" | "image">) {
  return { id, name, image };
}

export function cardSummary(entry: Pick<CatalogEntrySummary, "id" | "name" | "image" | "quality">) {
  return { ...imageSummary(entry), quality: entry.quality };
}
