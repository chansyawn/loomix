import type { ItemOf } from "@loomix/schema/catalog";
import type { CatalogEntryRow } from "../data/catalog";
import { formatNeighborOutfitBodyTypes } from "./presentation";
import type { createResourceReader } from "@/features/resources/reader";
import type { createImageResolver } from "@loomix/schema/assets";
import { readNeighborDocument } from "../../neighbors/data";
import { neighborAvatar } from "../../neighbors/portrait";

export async function readOutfitNeighbor(
  load: ReturnType<typeof createResourceReader>,
  id: number,
  image: ReturnType<typeof createImageResolver>,
) {
  const { neighbors } = await readNeighborDocument(load);
  const neighbor = neighbors.find((entry) => entry.id === id);
  return neighbor ? neighborAvatar(neighbor, image) : null;
}

export type NeighborOutfitDetail = {
  kind: "neighborOutfit";
  record: CatalogEntryRow & { record: ItemOf<"neighborOutfit"> };
  slotName: string | null;
  modelSizes: string;
};

export function neighborOutfitDetail(
  row: CatalogEntryRow & { record: ItemOf<"neighborOutfit"> },
): NeighborOutfitDetail {
  return {
    kind: "neighborOutfit",
    record: row,
    slotName: row.record.category,
    modelSizes: formatNeighborOutfitBodyTypes(row.record.bodyTypes),
  };
}
