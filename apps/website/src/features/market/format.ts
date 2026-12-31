import type { CropItem, MarketItem } from "@loomix/schema/market";
import type { OmnidexCategory } from "@/features/omnidex/category";
import type { ShopRow } from "@/features/shops/data";
import { m } from "@/paraglide/messages.js";

// 格连每日刷新的道路解锁和创想礼盒，在活动中都归到家具。
export function dailyMarketCategory(category: OmnidexCategory) {
  if (category === "construction" || category === "miscellaneous") return "furniture";
  if (category === "furniture" || category === "clothing") return category;
}

export function shopMarketCategory(row: ShopRow) {
  if (row.purchase.some((q) => q.sources.some((source) => source.kind === "dailyRefresh")))
    return dailyMarketCategory(row.category);
}

export function cropHint(quote: CropItem) {
  return quote.maxPriceWithCode !== null
    ? m.market_code_max({ price: quote.maxPriceWithCode })
    : quote.withCodeCount === 0
      ? m.market_no_code()
      : null;
}

export function publisherHint(item: MarketItem | undefined) {
  if (!item) return m.market_no_offer();
  const posted = m.market_players({ count: item.publisherCount });
  return item.withCodeCount === null
    ? posted
    : posted +
        " · " +
        (item.withCodeCount ? m.market_codes({ count: item.withCodeCount }) : m.market_no_code());
}
