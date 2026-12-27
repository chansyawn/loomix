import type { Choice } from "@/features/omnidex/filters/filter-types";
import type { OmnidexEntrySummary, TaggedRecord } from "@/features/omnidex/data/entry";
import type { ItemOf } from "@loomix/schema/catalog";
import type { InspoCardView } from "@/features/omnidex/cards/data";

export type FurnitureItem = TaggedRecord & {
  furnitureType: ItemOf<"furniture">["furnitureType"];
  size: ItemOf<"furniture">["size"];
  areaLoad: ItemOf<"furniture">["areaLoad"];
  colors: Choice[] | null;
  materialTags: Choice[] | null;
  inspoCards: InspoCardView[];
};

export type FurnitureMaterialUse = {
  furniture: FurnitureItem;
  recipes: { id: number; quantity: number }[];
};

export type FurnitureRow = Omit<FurnitureItem, "inspoCards"> | FurnitureSet;

export type FurnitureSet = OmnidexEntrySummary & {
  seriesName: string | null;
  componentIds: number[] | null;
};
