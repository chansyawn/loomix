import { m } from "@/paraglide/messages.js";
import type { Catalog, Collection } from "@loomix/schema/catalog";
import { createClothingNavigation } from "@/features/clothing/detail-navigation-model";
import { createPlantNavigation } from "@/features/plants/detail-navigation-model";
import type { PlantsData } from "@/features/plants/model";
import type { EntrySummary as Entry } from "../data/entry";
import type { ListedEntry } from "../data/omnidex";
import { collectionLabels } from "../collection-labels";
import { indexMembership } from "../data/membership";

export type DetailNavigationGroup = {
  key: string;
  label: string;
  entries: (Entry & { label?: string })[];
};
export type NavigationCandidate = {
  key: string;
  label: string;
  ids: readonly number[];
  entryLabel?: (entry: Entry) => string | undefined;
};

function collectionCandidate(collection: Collection, playerOutfit: boolean): NavigationCandidate {
  const name = collectionLabels[collection.memberKind].group;
  return {
    key: `collection-${collection.id}`,
    label: `${playerOutfit ? m.player_set() : m.same_collection({ name })} · ${collection.name}`,
    ids: [collection.id, ...(collection.memberIds ?? [])],
    entryLabel: (entry) =>
      entry.id === collection.id ? m.collection_overview({ name }) : undefined,
  };
}

export function createRelatedNavigation(
  catalog: Catalog,
  byId: Pick<ReadonlyMap<number, Entry & { record: ListedEntry }>, "get">,
  readPlants: () => PlantsData,
) {
  const memberships = indexMembership(catalog.collections, (group) => group.memberIds);
  const clothingNavigation = createClothingNavigation(catalog.items);
  let plantNavigation: ReturnType<typeof createPlantNavigation> | undefined;
  let seriesImages: Map<number, string | null> | undefined;

  function candidates(record: ListedEntry): NavigationCandidate[] {
    if ("memberKind" in record) return [collectionCandidate(record, false)];
    const groups: NavigationCandidate[] = [];
    let memberId: number | null = record.id;
    if (record.kind === "neighborOutfit" || record.kind === "clothing") {
      if (record.kind === "neighborOutfit") {
        const player =
          record.playerItemId === null ? undefined : byId.get(record.playerItemId)?.record;
        memberId = player && "kind" in player && player.kind === "clothing" ? player.id : null;
      }
      groups.push(...clothingNavigation(record, memberId));
    } else if (
      record.kind === "material" ||
      record.kind === "plant" ||
      record.kind === "seed" ||
      record.kind === "cropPlant" ||
      record.kind === "flowerPlant" ||
      record.kind === "growthStage"
    ) {
      const ids = (plantNavigation ??= createPlantNavigation(readPlants()))(record);
      if (ids.length) groups.push({ key: "growth", label: m.growing_harvest(), ids });
    }
    const collections = memberId === null ? [] : (memberships.get(memberId) ?? []);
    return groups.concat(
      collections.map((group) => collectionCandidate(group, record.kind === "neighborOutfit")),
    );
  }

  return (id: number): DetailNavigationGroup[] => {
    const current = byId.get(id);
    if (!current) return [];
    const groups: DetailNavigationGroup[] = [];
    for (const candidate of candidates(current.record)) {
      const entries: DetailNavigationGroup["entries"] = [];
      for (const target of new Set(candidate.ids)) {
        const entry = byId.get(target);
        if (target === id || !entry) continue;
        if ("memberKind" in entry.record && entry.record.memberKind === "plant") {
          seriesImages ??= new Map(readPlants().series.map((series) => [series.id, series.image]));
        }
        entries.push({
          id: target,
          name: entry.name,
          aliases: entry.aliases,
          rarity: entry.rarity,
          image: seriesImages?.get(target) ?? entry.image,
          label: candidate.entryLabel?.(entry),
        });
      }
      if (entries.length) groups.push({ key: candidate.key, label: candidate.label, entries });
    }
    return groups;
  };
}
