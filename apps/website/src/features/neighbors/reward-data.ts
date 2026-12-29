import type { AcquisitionHint } from "@loomix/schema/catalog";
import type { Neighbor } from "@loomix/schema/neighbors";
import type { RewardProjector } from "@/features/entry-relations/reward-data";

function projectExclusive(
  rewards: NonNullable<Neighbor["exclusiveRewards"]>,
  project: RewardProjector,
) {
  const { item, hintedItem, collections, cards } = project;
  const { furnitureCollectionId, inspoCardIds, recipeItemId, clothingItemIds, titleIds } = rewards;
  const recipe = recipeItemId === null ? null : hintedItem(recipeItemId);
  if (recipe && !recipe.card) throw new Error(`专属秘方缺少成品：${recipe.id}`);
  const set = furnitureCollectionId === null ? null : collections.get(furnitureCollectionId);
  const furniture = set
    ? {
        set: item(set.id),
        eventHintId: recipe?.hints?.length === 1 ? recipe.hints[0]!.sourceId : undefined,
        members: (set.memberIds ?? []).map((id) => ({
          item: hintedItem(id),
          cards: (cards.inspoByTarget.get(id) ?? []).map((card) => ({
            ...hintedItem(card.id),
            inEventPool: inspoCardIds.includes(card.id),
          })),
        })),
      }
    : null;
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

// 过半且唯一的共同来源由分组说明概括。同文的不同来源不能合并计数。
export function commonHintId(entries: readonly { hints: readonly AcquisitionHint[] | null }[]) {
  const counts = new Map<number, number>();
  for (const { hints } of entries)
    for (const { sourceId } of hints ?? []) counts.set(sourceId, (counts.get(sourceId) ?? 0) + 1);
  const majority = [...counts].filter(([, count]) => count > entries.length / 2 && count > 1);
  return majority.length === 1 ? majority[0]![0] : undefined;
}

type CompanionCard = { inEventPool: boolean; hints: readonly AcquisitionHint[] | null };

// 专属秘方的友邻事件提示在提取时已逐人核实。只有奖组中多数卡片也引用同一 ID 时，
// 分组说明才能替代这条提示。缺少印证、仅属套组或另有装修备忘的原文均保留。
export function companionCardHints(
  cards: readonly CompanionCard[],
  eventHintId: number | undefined,
) {
  const shared = commonHintId(cards.filter((card) => card.inEventPool));
  return ({ inEventPool, hints }: CompanionCard) =>
    hints?.filter(
      ({ sourceId }) => !inEventPool || sourceId !== eventHintId || sourceId !== shared,
    ) ?? [];
}
