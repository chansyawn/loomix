import type { ItemAmount } from "@loomix/schema/catalog";

export function rewardProbabilities(candidates: readonly (ItemAmount & { weight: number })[]) {
  const total = candidates.reduce((sum, candidate) => sum + candidate.weight, 0);
  return candidates.map(({ itemId, quantity, weight }) => ({
    itemId,
    quantity,
    probability: weight / total,
  }));
}
