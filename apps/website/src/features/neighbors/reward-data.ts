import type { Neighbor } from "@loomix/schema/neighbors";
import type { RewardProjector } from "@/features/entry-relations/reward-data";

function projectExclusive(
  rewards: NonNullable<Neighbor["exclusiveRewards"]>,
  project: RewardProjector,
) {
  const { item, hintedItem, collections, cards } = project;
  const { furnitureCollectionId, recipeItemId, clothingItemIds, titleIds } = rewards;
  const set = furnitureCollectionId === null ? null : collections.get(furnitureCollectionId);
  const furniture = set
    ? {
        set: item(set.id),
        members: (set.memberIds ?? []).map((id) => ({
          item: hintedItem(id),
          cards: (cards.inspoByTarget.get(id) ?? []).map((card) => hintedItem(card.id)),
        })),
      }
    : null;
  const recipe = recipeItemId === null ? null : hintedItem(recipeItemId);
  if (recipe && !recipe.card) throw new Error(`专属秘方缺少成品：${recipe.id}`);
  return {
    furniture,
    recipe: recipe?.card ? { card: recipe, dish: item(recipe.card.targetId) } : null,
    clothing: clothingItemIds.map(hintedItem),
    titles: titleIds.map(item),
  };
}

export function projectNeighborRewards(neighbor: Neighbor, project: RewardProjector) {
  const { amount } = project;
  return {
    keepsakes: neighbor.keepsakes.map(({ id, rank, requiresPass, cost, repeatCost, reward }) => ({
      id,
      rank,
      requiresPass,
      cost: amount(cost),
      repeatCost: repeatCost && amount(repeatCost),
      reward: amount(reward),
    })),
    exclusive: neighbor.exclusiveRewards && projectExclusive(neighbor.exclusiveRewards, project),
  };
}
export type NeighborRewards = ReturnType<typeof projectNeighborRewards>;
export type KeepsakeRow = NeighborRewards["keepsakes"][number];
