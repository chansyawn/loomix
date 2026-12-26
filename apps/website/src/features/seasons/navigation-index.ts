import type { Season } from "./data";

type RewardTarget = { kind: "wonder" | "milestone"; id: number };

// 列表已携带友邻档位。把其他兑换项和门槛按季索引，避免为显示季标加载整份奇季资料。
export function seasonNavigation(seasons: readonly Season[]) {
  return Object.fromEntries(
    seasons.map(({ id, calendar, neighbors, wonderKeepsakes, milestones }) => {
      const rewards: Record<number, RewardTarget | null> = {};
      const neighborPrizes = new Set(
        neighbors.flatMap(({ keepsakes }) => keepsakes.map(({ reward }) => reward.item.id)),
      );
      function add(itemId: number, target: RewardTarget) {
        // null 表示来源不唯一，此时也不再直达原来的友邻档位。
        rewards[itemId] = neighborPrizes.has(itemId) || itemId in rewards ? null : target;
      }
      for (const row of wonderKeepsakes) add(row.reward.item.id, { kind: "wonder", id: row.id });
      for (const tier of milestones) {
        for (const itemId of new Set(tier.rewards.map(({ item }) => item.id)))
          add(itemId, { kind: "milestone", id: tier.id });
      }
      return [
        id,
        {
          periods:
            calendar?.periods.map(({ server, startsAt, endsAt }) => ({
              server,
              startsAt,
              endsAt,
            })) ?? [],
          rewards,
        },
      ] as const;
    }),
  );
}
