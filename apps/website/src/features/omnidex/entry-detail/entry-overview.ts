import { ingredientUsage } from "@/features/dishes/ingredients/model";
import type { OmnidexEntryRow } from "../data/omnidex";
import type { OmnidexDetailData } from "./data";
import { overviewTags } from "./overview-tags";

export function entryOverview(data: OmnidexDetailData, { record }: OmnidexEntryRow) {
  if ("memberKind" in record)
    return {
      tagGroups: [],
      detailTags: { origin: [], furnitureType: [], furnitureSize: [] },
      filterTags: [],
      memberships: [],
      ingredientTags: [],
      hasUnconfirmedMembership: false,
    };
  const memberships = data.memberships(record).map((group) => ({
    id: group.id,
    name: group.name,
    rarity: group.rarity,
    image:
      group.memberKind === "plant"
        ? (data.view.plants.series.find((series) => series.id === group.id)?.image ?? null)
        : data.index.image(group.image),
    kind: group.memberKind,
    playerSet: record.kind === "neighborOutfit",
  }));
  return {
    ...overviewTags(data.index, record),
    memberships,
    hasUnconfirmedMembership: data.unconfirmedMemberKinds.has(record.kind),
    ingredientTags: ingredientUsage(data.ingredients, record.id)?.tags ?? [],
  };
}

export type EntryOverview = ReturnType<typeof entryOverview>;
