import { m } from "@/paraglide/messages.js";
import {
  compareMarketOffers,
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

export function offerSummary(quote: CropItem | MarketItem | undefined, codes: boolean) {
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
