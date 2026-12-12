import { m } from "@/paraglide/messages.js";
import type { Item, ItemOf } from "@loomix/schema/catalog";
import type { NavigationCandidate } from "@/features/omnidex/entry-detail/detail-navigation-model";
import { indexMembership } from "@/features/omnidex/data/membership";

export function createClothingNavigation(items: readonly Item[]) {
  const outfits = items.filter((item) => item.kind === "neighborOutfit");
  const byPlayer = indexMembership(outfits, (outfit) =>
    outfit.playerItemId === null ? [] : [outfit.playerItemId],
  );
  const byNeighbor = indexMembership(outfits, (outfit) =>
    outfit.neighborId === null ? [] : [outfit.neighborId],
  );

  return (
    current: ItemOf<"clothing" | "neighborOutfit">,
    playerId: number | null,
  ): NavigationCandidate[] => {
    const groups: NavigationCandidate[] = [];
    if (playerId !== null) {
      const ids =
        current.kind === "clothing"
          ? (byPlayer.get(playerId) ?? []).map((outfit) => outfit.id)
          : [playerId];
      groups.push({
        key: "counterparts",
        label: m.matching_outfit(),
        ids,
        entryLabel: (entry) =>
          `${entry.id === playerId ? m.player_model() : m.neighbor_model()} · ${entry.name}`,
      });
    }
    if (current.kind === "neighborOutfit" && current.neighborId !== null)
      groups.push({
        key: "neighbor-outfits",
        label: m.other_neighbor_clothing(),
        ids: (byNeighbor.get(current.neighborId) ?? []).map((outfit) => outfit.id),
      });
    return groups;
  };
}
