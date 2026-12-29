import { ingredientUsage } from "@/features/dishes/ingredients/model";
import { detailTagLabels } from "../filters/tag-labels";
import type { OmnidexEntryRow } from "../data/omnidex";
import type { OmnidexDetailData } from "./data";
import { overviewTags } from "./overview-tags";

export function entryOverview(data: OmnidexDetailData, { record }: OmnidexEntryRow) {
  if ("memberKind" in record)
    return {
      tagGroups: [],
      detailTags: { origin: [], furnitureType: [], furnitureSize: [] },
      otherTags: [],
      memberships: [],
      ingredientTags: [],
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
  const tags = ingredientUsage(data.ingredients, record.id)?.tags ?? [];
  return {
    ...overviewTags(data.index, record),
    memberships,
    ingredientTags: detailTagLabels(tags, data.index.tagIndex).map(({ id, name, group }) => ({
      id,
      name,
      group,
    })),
  };
}

export type EntryOverview = ReturnType<typeof entryOverview>;
