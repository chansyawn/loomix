import type { ItemAmount } from "@loomix/schema/catalog";

type Reward = ItemAmount & { weight: number | null };
type Outcome = ItemAmount & { probability: number | null };

export function rewardProbabilities(
  candidates: readonly (ItemAmount & { weight: number })[],
): (ItemAmount & { probability: number })[];
export function rewardProbabilities(candidates: readonly Reward[]): Outcome[];
export function rewardProbabilities(candidates: readonly Reward[]): Outcome[] {
  // 附加条件可能改变整组分母，不能把未知权重当作零。
  const known = candidates.every(({ weight }) => weight !== null);
  if (!known && candidates.some(({ weight }) => weight !== null))
    throw new Error("同一组奖励的权重需要一起确认");
  const total = candidates.reduce((sum, candidate) => sum + (candidate.weight ?? 0), 0);
  return candidates.map(({ itemId, quantity, weight }) => ({
    itemId,
    quantity,
    probability: weight === null ? null : weight / total,
  }));
}
