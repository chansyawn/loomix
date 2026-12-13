import type { ItemOf } from "@loomix/schema/catalog";
import type { OmnidexEntryRow } from "@/features/omnidex/data/omnidex";
import { formatNeighborOutfitBodyTypes } from "./presentation";
import type { Neighbors } from "@loomix/schema/neighbors";
import type { createImageResolver } from "@loomix/schema/assets";
import { neighborAvatar } from "@/features/neighbors/portrait";

export function projectOutfitNeighbor(
  { neighbors }: Neighbors,
  id: number,
  image: ReturnType<typeof createImageResolver>,
) {
  const neighbor = neighbors.find((entry) => entry.id === id);
  return neighbor ? neighborAvatar(neighbor, image) : null;
}

export type NeighborOutfitDetail = {
  kind: "neighborOutfit";
  record: Pick<OmnidexEntryRow, "id" | "image" | "name">;
  slotName: string | null;
  modelSizes: string;
};

export function neighborOutfitDetail(
  row: OmnidexEntryRow & { record: ItemOf<"neighborOutfit"> },
): NeighborOutfitDetail {
  return {
    kind: "neighborOutfit",
    record: { id: row.id, name: row.name, image: row.image },
    slotName: row.record.slotName,
    modelSizes: formatNeighborOutfitBodyTypes(row.record.bodyTypes),
  };
}
