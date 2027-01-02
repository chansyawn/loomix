import type { ShopCategory } from "@loomix/schema/market";

export type MarketIndex = {
  crops: number[];
  goods: [number, number, ShopCategory][];
  names?: Record<number, string>;
};
export function marketCatalog(index: MarketIndex) {
  const crops = new Set(index.crops);
  const byGoods = new Map<number, { itemId: number; category: ShopCategory }>();
  const byItem = new Map<number, { goodsIds: number[]; category: ShopCategory }>();
  for (const [goodsId, itemId, category] of index.goods) {
    const entry = byItem.get(itemId) ?? { goodsIds: [], category };
    if (byGoods.has(goodsId) || entry.category !== category) throw new Error("市集商品映射冲突");
    byGoods.set(goodsId, { itemId, category });
    entry.goodsIds.push(goodsId);
    byItem.set(itemId, entry);
  }
  return { crops, byGoods, byItem, names: index.names ?? {} };
}
export type MarketCatalog = ReturnType<typeof marketCatalog>;
