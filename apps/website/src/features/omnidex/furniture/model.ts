import type { CatalogEntrySummary, CategorizedRecord } from "../data/entry";
import type { InspoCardView } from "../cards/data";

export type FurnitureItem = CategorizedRecord & {
  furnitureCategory: string | null;
  size: string | null;
  colors: string[] | null;
  materials: string[] | null;
  inspoCards: InspoCardView[];
};

export type FurnitureMaterialUse = {
  furniture: FurnitureItem;
  recipes: { id: number; name: string; quantity: number }[];
};

export type FurnitureSet = CatalogEntrySummary & {
  seriesName: string | null;
  componentIds: number[] | null;
};
