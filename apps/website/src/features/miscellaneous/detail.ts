import { notFound } from "@tanstack/react-router";
import { sourceTreesForItem } from "@/features/plants/model";
import type { OmnidexProjections } from "@/features/omnidex/data/projections";

export function buildMiscellaneousDetail(collection: OmnidexProjections, id: number) {
  const record =
    collection.miscellaneous.find((item) => item.id === id) ??
    collection.utilityItems.find((item) => item.id === id);
  if (!record) throw notFound();
  return {
    record,
    sourceTrees: sourceTreesForItem(collection.plants, id),
  };
}

export type MiscellaneousDetail = ReturnType<typeof buildMiscellaneousDetail>;
