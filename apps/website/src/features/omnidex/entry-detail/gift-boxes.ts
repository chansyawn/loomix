import type { GiftBoxSource } from "@loomix/schema/catalog";
import type { CardReference } from "../cards/data";
import { entrySummary, type EntrySummary } from "../data/entry";
import type { OmnidexIndexes } from "../data/indexes";

type BoxSource =
  | Extract<GiftBoxSource, { kind: "hangoutWin" | "hangoutTreasure" }>
  | { kind: "shop" | "otherBox" | "visitorGift"; name: string };

export type GiftBoxRelation = EntrySummary & { probability: number };

export type GiftBoxDetail = {
  rewards: (GiftBoxRelation & { quantity: number; card?: CardReference })[];
  sources: BoxSource[];
};

export function indexGiftBoxes(indexes: OmnidexIndexes) {
  const boxes = new Map<number, GiftBoxDetail>();
  const byReward = new Map<number, GiftBoxRelation[]>();
  const { catalog, base } = indexes;
  const names = new Map(catalog.items.map((item) => [item.id, item.name]));
  function boxSource(source: GiftBoxSource): BoxSource {
    if (source.kind === "shop") {
      const shop = catalog.shops.find((entry) => entry.id === source.shopId);
      if (!shop) throw new Error(`找不到礼盒来源商店 ${source.shopId}`);
      return { kind: "shop", name: shop.name };
    }
    if ("itemId" in source) {
      const name = names.get(source.itemId);
      if (!name) throw new Error(`找不到礼盒来源物品 ${source.itemId}`);
      return { kind: source.kind, name };
    }
    return source;
  }
  for (const item of indexes.listed) {
    if (item.kind !== "utilityItem" || !item.giftBox) continue;
    const box = entrySummary(base(item));
    const { rewards: candidates } = item.giftBox;
    const totalWeight = candidates.reduce((total, candidate) => total + candidate.weight, 0);
    const rewards = candidates.map(({ itemId, quantity, weight }) => {
      const reward = indexes.ingredientItemsById.get(itemId);
      if (!reward?.browsable && !reward?.card)
        throw new Error(`礼盒 ${item.id} 的奖励 ${itemId} 缺少详情入口`);
      const probability = weight / totalWeight;
      // 创想卡的跳转目标是家具详情，但反查来源必须使用卡片自身的身份。
      const sources = byReward.get(itemId) ?? [];
      sources.push({ ...box, probability });
      byReward.set(itemId, sources);
      return { ...entrySummary(reward), quantity, probability, card: reward.card };
    });
    boxes.set(item.id, { rewards, sources: item.giftBox.sources.map(boxSource) });
  }
  return { boxes, byReward };
}
