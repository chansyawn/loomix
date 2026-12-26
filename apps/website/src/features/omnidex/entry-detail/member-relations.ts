import { m } from "@/paraglide/messages.js";
import { furnitureMember } from "@/features/furniture/detail";
import { withCardAliases } from "../cards/data";
import { collectionLabels } from "../collection-labels";
import { entrySummary, type EntrySummary } from "../data/entry";
import { indexMembership } from "../data/membership";
import type { OmnidexEntryRow, OmnidexIndex } from "../data/omnidex";
import { seedHarvestIds, type PlantItem, type PlantsData } from "@/features/plants/model";

type MemberGroup = { id: string; title: string; items: EntrySummary[] };

function fruits(tree: PlantItem) {
  return (tree.treeDrops ?? [])
    .filter((drop) => drop.source === "fruit")
    .map((drop) => drop.itemId);
}

export function createMemberRelations(index: OmnidexIndex, plants: () => PlantsData) {
  const outfits = index.catalog.items.filter((item) => item.kind === "neighborOutfit");
  const byPlayer = indexMembership(outfits, (item) =>
    item.playerItemId === null ? [] : [item.playerItemId],
  );
  const byNeighbor = indexMembership(outfits, (item) =>
    item.neighborId === null ? [] : [item.neighborId],
  );
  const collections = indexMembership(index.catalog.collections, (group) => group.memberIds);

  const unconfirmedMemberKinds = new Set<string>(
    index.catalog.collections
      .filter((group) => group.memberIds === null)
      .map((group) => group.memberKind),
  );
  function memberships(record: OmnidexEntryRow["record"]) {
    if ("memberKind" in record) return [];
    const id = record.kind === "neighborOutfit" ? record.playerItemId : record.id;
    return id === null ? [] : (collections.get(id) ?? []);
  }

  function resolve(ids: Iterable<number>) {
    return [...new Set(ids)].flatMap((id) => {
      const row = index.byId.get(id);
      if (!row) return [];
      const kind = "kind" in row.record ? row.record.kind : undefined;
      if (kind === "furniture")
        return furnitureMember(
          row,
          index.indexes.cards.inspoByTarget.get(id) ?? [],
          index.indexes.ingredientItemsById,
        );
      const summary = entrySummary(row);
      return kind === "dish"
        ? withCardAliases(summary, index.indexes.cards.byTarget.get(id) ?? [])
        : summary;
    });
  }

  function memberRelations({ record }: OmnidexEntryRow) {
    const groups: MemberGroup[] = [];
    const counterparts: EntrySummary[] = [];
    const sourceSeeds: EntrySummary[] = [];
    const result = { groups, counterparts, sourceSeeds };
    if ("memberKind" in record) return result;
    const { id } = record;
    const neighbor = record.kind === "neighborOutfit";
    const playerId = neighbor ? record.playerItemId : id;
    const player = neighbor && playerId !== null ? index.byId.get(playerId)?.record : undefined;
    if (player && "kind" in player && player.kind === "clothing")
      counterparts.push(...resolve([player.id]));
    if (record.kind === "clothing")
      counterparts.push(...resolve((byPlayer.get(id) ?? []).map((item) => item.id)));

    function addGroup(key: string, title: string, ids: number[]) {
      const items = resolve(ids.filter((target) => target !== id && target !== playerId));
      if (items.length) groups.push({ id: key, title, items });
    }

    if (neighbor && record.neighborId !== null)
      addGroup(
        "neighbor-outfits",
        m.other_neighbor_clothing(),
        (byNeighbor.get(record.neighborId) ?? []).map((item) => item.id),
      );

    for (const collection of memberships(record)) {
      const name = collectionLabels[collection.memberKind].group;
      const label = neighbor ? m.player_set() : m.same_collection({ name });
      addGroup(
        `collection-${collection.id}`,
        `${label} · ${collection.name}`,
        collection.memberIds ?? [],
      );
    }

    if (record.kind === "plant" || record.kind === "material" || record.kind === "seed") {
      const data = plants();
      const covered = new Set(groups.flatMap((group) => group.items.map((item) => item.id)));
      const addProducts = (key: string, title: string, ids: number[]) => {
        const remaining = ids.filter((target) => !covered.has(target));
        addGroup(key, title, remaining);
        for (const target of remaining) covered.add(target);
      };
      if (record.kind === "seed") {
        const seed = data.seeds.find((item) => item.id === id);
        const trees = data.items.filter((tree) => seed?.plantIds.includes(tree.id));
        for (const plantId of seed?.plantIds ?? []) covered.add(plantId);
        addProducts("seed-fruits", m.fruit_yields(), trees.flatMap(fruits));
      } else {
        const seeds = data.seeds.filter((seed) => seed.plantIds.includes(id));
        for (const seed of seeds) {
          const harvests = seedHarvestIds(seed, data.stocks);
          if (harvests.has(id))
            addProducts(`harvest-${seed.id}`, `${m.harvestable()} · ${seed.name}`, [...harvests]);
        }
        const trees = (data.sourceTreesByItemId.get(id) ?? []).filter((tree) =>
          fruits(tree).includes(id),
        );
        sourceSeeds.push(
          ...resolve(
            trees
              .flatMap((tree) => tree.summary.seeds.map((seed) => seed.id))
              .filter((seedId) => !seeds.some((seed) => seed.id === seedId)),
          ),
        );
        for (const tree of trees)
          addProducts(`fruits-${tree.id}`, `${m.fruit_yields()} · ${tree.name}`, fruits(tree));
      }
    }
    return result;
  }
  return { memberships, memberRelations, unconfirmedMemberKinds };
}
