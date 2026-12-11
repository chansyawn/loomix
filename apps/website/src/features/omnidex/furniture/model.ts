import type { CatalogEntrySummary, TaggedRecord } from "../data/entry";
import type { ItemOf } from "@loomix/schema/catalog";
import type { InspoCardView } from "../cards/data";

export type FurnitureItem = TaggedRecord & {
  furnitureType: ItemOf<"furniture">["furnitureType"];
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
