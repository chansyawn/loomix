import type { RewardAmount } from "@/features/entry-relations/reward-data";
import { keepsakeTiers, type KeepsakeTier } from "@/features/neighbors/keepsake-tiers";
import { groupKeepsakeSources } from "@/features/omnidex/entry-detail/reward-model";
import type { Season } from "./data";

function sameAmount(a?: RewardAmount | null, b?: RewardAmount | null) {
  return a?.item.id === b?.item.id && a?.quantity === b?.quantity;
}

export function wonderExchange({
  wonderKeepsakes,
  neighbors,
}: Pick<Season, "wonderKeepsakes" | "neighbors">) {
  const first = wonderKeepsakes[0];
  if (!first) return;
  const commonCost = wonderKeepsakes.every(({ cost }) => sameAmount(cost, first.cost));
  const sources = neighbors.flatMap((neighbor) =>
    neighbor.keepsakes
      .filter(({ reward }) => reward.item.id === first.cost.item.id)
      .map((row) => ({ neighbor, row })),
  );
  const groups = groupKeepsakeSources(sources);
  const sharedSource =
    groups.length === 1 && sources.length === neighbors.length ? groups[0]!.row : undefined;
  return { unitCost: commonCost ? first.cost : undefined, sharedSource, sources };
}

export function sharedCompletion(collections: Season["collections"]) {
  const first = collections[0];
  if (!first?.memberCount) return;
  if (
    collections.every(
      ({ memberCount, rewards }) =>
        memberCount === first.memberCount &&
        rewards.length === first.rewards.length &&
        rewards.every((reward, i) => sameAmount(reward, first.rewards[i])),
    )
  )
    return first;
}

type Slot = "standard" | "pass";

function offer(tier: KeepsakeTier | undefined, slot: Slot) {
  const entry = tier?.[slot];
  if (!tier || !entry) return;
  // 随普通礼领取的季卡礼沿用同档首价，再兑仍按奖品各自计价。
  const included = entry.cost.quantity === 0;
  return {
    reward: entry.reward,
    first: included ? tier.first : entry.cost,
    repeat: entry.repeatCost,
    included,
  };
}

export type KeepsakeOffer = NonNullable<ReturnType<typeof offer>>;
export type KeepsakeDifference = {
  rank: number;
  slot: Slot;
  offers: (KeepsakeOffer | undefined)[];
  commonPrice?: Pick<KeepsakeOffer, "first" | "repeat">;
};

export function keepsakeDifferences(neighbors: Pick<Season["neighbors"][number], "keepsakes">[]) {
  const differences: KeepsakeDifference[] = [];
  if (neighbors.length < 2) return differences;
  // 奇季投影已经按当季阿奇宝筛过，每位友邻至多有一组。
  const columns = neighbors.map(({ keepsakes }) => {
    const tiers = keepsakeTiers(keepsakes)[0]?.tiers ?? [];
    return new Map(tiers.map((tier) => [tier.rank, tier]));
  });
  const ranks = new Set(columns.flatMap((column) => [...column.keys()]));
  for (const rank of [...ranks].sort((a, b) => a - b)) {
    for (const slot of ["standard", "pass"] as const) {
      const offers = columns.map((column) => offer(column.get(rank), slot));
      const first = offers.find((value) => value !== undefined);
      if (!first) continue;
      const samePrice = offers.every(
        (value) =>
          value?.included === first.included &&
          sameAmount(value.first, first.first) &&
          sameAmount(value.repeat, first.repeat),
      );
      if (samePrice && offers.every((value) => sameAmount(value?.reward, first.reward))) continue;
      const commonPrice = samePrice ? { first: first.first, repeat: first.repeat } : undefined;
      differences.push({ rank, slot, offers, commonPrice });
    }
  }
  return differences;
}
