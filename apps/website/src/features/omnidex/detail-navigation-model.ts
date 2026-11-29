import type { Catalog, Collection } from "@loomix/schema/catalog";
import { createClothingNavigation } from "../clothing/detail-navigation-model";
import { createPlantNavigation } from "../plants/detail-navigation-model";
import type { PlantsData } from "../plants/model";
import type { CatalogEntrySummary } from "../omnidex-view";
import type { ListedEntry } from "./catalog";
import { collectionLabels } from "./collection-labels";
import { indexMembership } from "./membership";

type Entry = Pick<CatalogEntrySummary, "id" | "name" | "image">;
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
    label: `${playerOutfit ? "玩家款所属套装" : `同${name}`} · ${collection.name}`,
    ids: [collection.id, ...(collection.memberIds ?? [])],
    entryLabel: (entry) => (entry.id === collection.id ? `${name}概览` : undefined),
  };
}

export function createRelatedNavigation(
  catalog: Catalog,
  byId: ReadonlyMap<number, Entry & { record: ListedEntry }>,
  plants: PlantsData,
) {
  const memberships = indexMembership(catalog.collections, (group) => group.memberIds);
  const clothingNavigation = createClothingNavigation(catalog.items);
  const plantNavigation = createPlantNavigation(plants);
  const seriesImages = new Map(plants.series.map((series) => [series.id, series.image]));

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
    } else {
      const ids = plantNavigation(record);
      if (ids.length) groups.push({ key: "growth", label: "种植与收获", ids });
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
        entries.push({
          id: target,
          name: entry.name,
          image: seriesImages.get(target) ?? entry.image,
          label: candidate.entryLabel?.(entry),
        });
      }
      if (entries.length) groups.push({ key: candidate.key, label: candidate.label, entries });
    }
    return groups;
  };
}
