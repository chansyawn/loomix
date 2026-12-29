import type { GatheringGroup, GatheringSource } from "@loomix/schema/website-resources";
import type { OmnidexIndexes } from "@/features/omnidex/data/indexes";
import { rewardProbabilities } from "@/features/omnidex/data/reward-probabilities";
import { entrySummary } from "@/features/omnidex/data/entry";

export function indexGathering({ catalog, ingredientItemsById, image }: OmnidexIndexes) {
  const items = new Map(catalog.items.map((item) => [item.id, item]));
  const groups = catalog.gathering.map((group): GatheringGroup => {
    const target = group.activity === "digging" ? null : items.get(group.itemId);
    const rewards = rewardProbabilities(group.rewards).map(({ itemId, quantity, probability }) => {
      const item = ingredientItemsById.get(itemId);
      if (!item?.browsable && !item?.card)
        throw new Error(`采集来源 ${group.id} 的奖励 ${itemId} 缺少详情入口`);
      return {
        ...entrySummary(item),
        card: item.card,
        quantity,
        probability,
      };
    });
    const common = { probabilityReference: group.probabilityReference, rewards };
    if (group.activity === "digging")
      return { ...common, activity: group.activity, id: group.ruleId, trigger: group.trigger };
    if (!target) throw new Error(`缺少采集对象 ${group.id}`);
    return {
      ...common,
      activity: group.activity,
      id: group.itemId,
      name: target.name,
      image: image(target.image),
      gatherCount: group.gatherCount,
    };
  });
  const byTree = new Map<number, GatheringGroup>();
  const byReward = new Map<number, GatheringSource[]>();
  for (const group of groups) {
    if (group.activity === "felling") byTree.set(group.id, group);
    const { rewards, ...source } = group;
    for (const { id, quantity, probability } of rewards) {
      const sources = byReward.get(id) ?? [];
      sources.push({ ...source, quantity, probability });
      byReward.set(id, sources);
    }
  }
  return { groups, byReward, byTree };
}
