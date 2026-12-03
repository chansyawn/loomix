import { ingredientUsage } from "../ingredients/model";
import type { CatalogEntryRow } from "../data/catalog";
import type { CatalogDetailData } from "./data";
import { overviewTags } from "./overview-tags";

export function entryOverview(data: CatalogDetailData, { record }: CatalogEntryRow) {
  if ("memberKind" in record)
    return {
      tagGroups: [],
      detailTags: { origin: [], furnitureType: [], furnitureSize: [] },
      filterTags: [],
      memberships: [],
      ingredientTags: [],
      hasUnconfirmedMembership: false,
    };
  const memberships = data.index.catalog.collections
    .filter((group) => group.memberIds?.includes(record.id))
    .map((group) => ({
      id: group.id,
      name: group.name,
      image:
        group.memberKind === "plant"
          ? (data.view.plants.series.find((series) => series.id === group.id)?.image ?? null)
          : data.index.image(group.image),
      kind: group.memberKind,
    }));
  return {
    ...overviewTags(data.index, record),
    memberships,
    hasUnconfirmedMembership: data.index.catalog.collections.some(
      (group) => group.memberKind === record.kind && group.memberIds === null,
    ),
    ingredientTags: ingredientUsage(data.ingredients, record.id)?.tags ?? [],
  };
}

export type EntryOverview = ReturnType<typeof entryOverview>;
