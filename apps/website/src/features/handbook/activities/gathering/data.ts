import type { GatheringGroup, GatheringSources } from "@loomix/schema/website-resources";
import type { OmnidexIndexes } from "@/features/omnidex/data/indexes";
import { entrySummary } from "@/features/omnidex/data/entry";

export function indexGathering({ catalog, ingredientItemsById, image }: OmnidexIndexes) {
  const items = new Map(catalog.items.map((item) => [item.id, item]));
  const byReward = new Map<number, GatheringSources>();
  const groups = catalog.gathering.map((group): GatheringGroup => {
    const target = group.activity === "digging" ? null : items.get(group.itemId);
    if (target === undefined) throw new Error(`缺少采集对象 ${group.id}`);
    const total = group.rewards.reduce((sum, reward) => sum + (reward.weight ?? 0), 0);
    const rewards = group.rewards.map(({ itemId, quantity, weight }) => {
      const item = ingredientItemsById.get(itemId);
      if (!item?.browsable && !item?.card)
        throw new Error(`采集来源 ${group.id} 的奖励 ${itemId} 缺少详情入口`);
      const sources = byReward.get(itemId) ?? {};
      if (group.activity === "mining" && target) {
        const minerals = (sources.mining ??= []);
        if (!minerals.some((mineral) => mineral.id === target.id))
          minerals.push({ id: target.id, name: target.name });
      }
      if (group.activity === "felling") sources.felling = true;
      if (group.activity === "digging") sources.digging = true;
      byReward.set(itemId, sources);
      return {
        ...entrySummary(item),
        card: item.card,
        quantity,
        probability: weight === null ? null : weight / total,
      };
    });
    return {
      activity: group.activity,
      id: group.activity === "digging" ? group.ruleId : group.itemId,
      name: target?.name ?? null,
      image: target ? image(target.image) : null,
      rewards,
    };
  });
  return { groups, byReward };
}
