import { CatchOutcomeSchema, type HangoutGame, type ItemAmount } from "@loomix/schema/catalog";
import type { HangoutRewards, HangoutSource } from "@loomix/schema/website-resources";
import type { OmnidexIndexes } from "@/features/omnidex/data/indexes";
import { rewardProbabilities } from "@/features/omnidex/data/reward-probabilities";

type Match = Exclude<HangoutGame, { activity: "treasure" }>;
type MatchRewards = HangoutRewards["matches"][number];

// 仅当三种结果的物品、数量和权重都一致时合并，展示顺序沿用第一场比赛的客户端顺序。
function matchKey(game: Match) {
  return JSON.stringify(
    CatchOutcomeSchema.options.map((outcome) =>
      [...game[outcome]]
        .sort((a, b) => a.itemId - b.itemId)
        .map(({ itemId, quantity, weight }) => [itemId, quantity, weight]),
    ),
  );
}

export function indexHangoutRewards({ catalog, ingredientItemsById }: OmnidexIndexes) {
  const groups = new Map<string, MatchRewards>();
  const materials = new Set(
    catalog.items.filter((item) => item.kind === "material").map((item) => item.id),
  );
  const byReward = new Map<number, HangoutSource[]>();
  let treasure: HangoutRewards["treasure"] = null;

  function reward({ itemId, quantity, probability = 1 }: ItemAmount & { probability?: number }) {
    const item = ingredientItemsById.get(itemId);
    if (!item?.browsable) throw new Error(`友邻小游戏奖励 ${itemId} 缺少物品详情入口`);
    const { id, name, image, rarity } = item;
    return { id, name, image, rarity, quantity, probability };
  }
  function addSource(id: number, source: HangoutSource) {
    const sources = byReward.get(id) ?? [];
    sources.push(source);
    byReward.set(id, sources);
  }
  for (const game of catalog.hangoutGames) {
    if (game.activity === "treasure") {
      treasure = reward(game.reward);
      continue;
    }
    const key = matchKey(game);
    const group = groups.get(key);
    if (group) group.activities.push(game.activity);
    else {
      const lose = rewardProbabilities(game.lose).map(reward);
      const uniform =
        lose.length > 1 &&
        lose.every((item) => materials.has(item.id) && item.probability === lose[0].probability);
      groups.set(key, {
        activities: [game.activity],
        win: rewardProbabilities(game.win).map(reward),
        draw: rewardProbabilities(game.draw).map(reward),
        lose,
        uniformMaterialChance: uniform ? lose[0].probability : null,
      });
    }
  }
  const matches = [...groups.values()];
  for (const group of matches)
    for (const outcome of CatchOutcomeSchema.options)
      for (const { id, quantity, probability } of group[outcome])
        addSource(id, { activities: group.activities, outcome, quantity, probability });
  if (treasure) addSource(treasure.id, { outcome: "participate", quantity: treasure.quantity });
  return { rewards: { matches, treasure }, byReward };
}
