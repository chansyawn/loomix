import { m } from "@/paraglide/messages.js";
import {
  compareMarketOffers,
  type CropItem,
  type MarketCategory,
  type MarketOffer,
  type ShopCategory,
  type ShopItem,
} from "@loomix/schema/market";
import type { MarketCrop } from "@loomix/schema/website-resources";
import type { OmnidexCategory } from "@/features/omnidex/category";
import type { ShopPurchaseQuotes } from "@/features/omnidex/data/purchase-quotes";
import type { ShopRow } from "@/features/shops/data";
import { defaultShopId } from "@/features/shops/location";
import type { PriceCurrency, PurchaseQuote } from "@/features/shops/quotes";

export type SelectedItem =
  | (MarketCrop & { category: "crops" })
  | {
      category: ShopCategory;
      id: number;
      name: string;
      image: string | null;
      currency?: PriceCurrency;
    };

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

export function priceChange(price: number, regular: number | undefined) {
  if (!regular || regular <= 0) return;
  const difference = price - regular;
  // 正负半个百分点对称取整，避免把小幅下跌显示成 -0%。
  return Math.sign(difference) * Math.round((Math.abs(difference) * 100) / regular) || 0;
}

export function offerSummary(quote: CropItem | ShopItem | undefined, codes: boolean) {
  const crop = quote && "maxPriceWithCode" in quote ? quote : undefined;
  const price = codes ? crop?.maxPriceWithCode : crop?.maxPrice;
  const count = codes ? quote?.withCodeCount : quote?.publisherCount;
  return { price: price ?? null, count: count ?? 0 };
}

export function sortOffers(
  rows: readonly MarketOffer[],
  category: MarketCategory,
  ascending: boolean,
) {
  return [...rows].sort((a, b) => compareMarketOffers(a, b, category, ascending));
}

export function shopShareLabel(count: number | undefined, checkedAt: string | undefined) {
  if (!checkedAt) return m.market_view_shares();
  return count ? m.market_shared_by({ count }) : m.market_no_shares();
}
