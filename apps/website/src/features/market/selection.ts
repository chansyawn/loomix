import type { OmnidexCategory } from "@/features/omnidex/category";
import type { ShopPurchaseQuotes } from "@/features/omnidex/data/purchase-quotes";
import type { ShopRow } from "@/features/shops/data";
import { defaultShopId } from "../shops/location.ts";
import type { PurchaseQuote } from "@/features/shops/quotes";
import type { ShopCategory } from "@loomix/schema/market";

// 格连每日刷新的道路解锁和创想礼盒，在活动中都归到家具。
export function dailyMarketCategory(category: OmnidexCategory) {
  if (category === "construction" || category === "miscellaneous") return "furniture";
  if (category === "furniture" || category === "clothing") return category;
}

export function shopMarketCategory(row: ShopRow) {
  if (dailyCurrency(row.purchase)) return dailyMarketCategory(row.category);
}

export function dailyCurrency(quotes: readonly PurchaseQuote[]) {
  return quotes.find((quote) => quote.sources.some((source) => source.kind === "dailyRefresh"))
    ?.currency;
}

export function dailyShopCurrency(shops: readonly ShopPurchaseQuotes[]) {
  const shop = shops.find(({ id }) => id === defaultShopId);
  return shop && dailyCurrency(shop.prices);
}

// 用实际发布的格连视图核对列表和详情共用的补采入口，防止分类与采集索引漂移。
export function verifyMarketSelection(
  rows: Iterable<ShopRow>,
  index: ReadonlyMap<number, { category: ShopCategory }>,
) {
  const missing = new Set(index.keys());
  for (const row of rows) {
    if (!dailyCurrency(row.purchase)) continue;
    const category = dailyMarketCategory(row.category);
    if (!category || index.get(row.id)?.category !== category)
      throw new Error(`格连每日刷新物品 ${row.id} 与市集索引分类不一致`);
    missing.delete(row.id);
  }
  if (missing.size) throw new Error(`格连商店缺少市集物品：${[...missing].join("、")}`);
}
