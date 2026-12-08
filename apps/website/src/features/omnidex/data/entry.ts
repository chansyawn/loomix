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

export type CategorizedRecord = CatalogEntrySummary & { category: string | null };
