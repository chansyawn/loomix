import type { ShopCategory } from "./index.ts";

export type MarketIndex = {
  crops: number[];
  goods: [goodsId: number, itemId: number, category: ShopCategory, levelThree: boolean][];
};
export function marketCatalog(index: MarketIndex) {
  const crops = new Set(index.crops);
  const byGoods = new Map<number, { itemId: number; category: ShopCategory }>();
  // 分类采集接受全部等级，单查只使用三级店页的商品。
  const byItem = new Map<number, { levelThreeId: number; category: ShopCategory }>();
  for (const [goodsId, itemId, category, levelThree] of index.goods) {
    if (byGoods.has(goodsId)) throw new Error("市集商品映射冲突");
    byGoods.set(goodsId, { itemId, category });
    if (!levelThree) continue;
    if (byItem.has(itemId)) throw new Error(`物品 ${itemId} 有多个三级商店商品`);
    byItem.set(itemId, { levelThreeId: goodsId, category });
  }
  for (const { itemId, category } of byGoods.values()) {
    if (byItem.get(itemId)?.category !== category)
      throw new Error(`物品 ${itemId} 缺少同分类的三级商店商品`);
  }
  return { crops, byGoods, byItem };
}
export type MarketCatalog = ReturnType<typeof marketCatalog>;

// 格连每日刷新的道路解锁和创想礼盒，在活动中都归到家具。
export function dailyMarketCategory(category: string): ShopCategory | undefined {
  if (category === "construction" || category === "miscellaneous") return "furniture";
  if (category === "furniture" || category === "clothing") return category;
}

export type DailyQuote<T> = { sources: readonly { kind: string }[]; currency: T };
export function dailyCurrency<T>(quotes: readonly DailyQuote<T>[]) {
  return quotes.find((quote) => quote.sources.some((source) => source.kind === "dailyRefresh"))
    ?.currency;
}
