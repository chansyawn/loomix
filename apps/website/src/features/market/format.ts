import { m } from "@/paraglide/messages.js";
import {
  compareMarketOffers,
  needsShopCheck,
  type CropItem,
  type MarketCategory,
  type MarketOffer,
  type ShopCategory,
  type MarketItem,
} from "@loomix/schema/market";
import type { MarketCrop } from "@loomix/schema/website-resources";
import type { PriceCurrency } from "@/features/shops/quotes";

export type SelectedItem =
  | (MarketCrop & { category: "crops" })
  | {
      category: ShopCategory;
      id: number;
      name: string;
      image: string | null;
      currency?: PriceCurrency;
    };

export function priceChange(price: number, regular: number | undefined) {
  if (!regular || regular <= 0) return;
  const difference = price - regular;
  // 正负半个百分点对称取整，避免把小幅下跌显示成 -0%。
  return Math.sign(difference) * Math.round((Math.abs(difference) * 100) / regular) || 0;
}

export function offerPrice(quote: CropItem | MarketItem | undefined, codes: boolean) {
  if (!quote || !("maxPriceWithCode" in quote)) return null;
  return codes ? quote.maxPriceWithCode : quote.maxPrice;
}

export function offerCount(
  category: MarketCategory,
  quote: MarketItem | undefined,
  codes: boolean,
  checkedAt: string | undefined,
) {
  if (quote) return codes ? quote.withCodeCount : quote.publisherCount;
  // 商店的分类样本可能漏掉商品。单查前无法据此确认分享人数为零。
  return category === "crops" || checkedAt ? 0 : null;
}

export function sortOffers(
  rows: readonly MarketOffer[],
  category: MarketCategory,
  ascending: boolean,
) {
  return [...rows].sort((a, b) => compareMarketOffers(a, b, category, ascending));
}

export function shopShareLabel(
  count: number | undefined,
  checkedAt: string | undefined,
  now = Date.now(),
) {
  if (count) return m.market_shared_by({ count });
  return needsShopCheck(checkedAt, now) ? m.market_view_shares() : m.market_no_shares();
}
