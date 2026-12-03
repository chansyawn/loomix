import type { ItemOf } from "@loomix/schema/catalog";
import type { CatalogEntryRow } from "../data/catalog.ts";
import { formatNeighborOutfitBodyTypes } from "./presentation.ts";

export type NeighborOutfitDetail = {
  kind: "neighborOutfit";
  record: Pick<CatalogEntryRow, "id" | "name" | "image" | "quality" | "description">;
  slotName: string | null;
  modelSizes: string;
};

export function neighborOutfitDetail(
  row: CatalogEntryRow & { record: ItemOf<"neighborOutfit"> },
): NeighborOutfitDetail {
  const { id, name, image, quality, description } = row;
  return {
    kind: "neighborOutfit",
    record: { id, name, image, quality, description },
    slotName: row.record.category,
    modelSizes: formatNeighborOutfitBodyTypes(row.record.bodyTypes),
  };
}
