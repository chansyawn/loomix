import type { CropItem, MarketOffer, ShopCategory, ShopItem } from "@loomix/schema/market";
import type { MarketCrop } from "@loomix/schema/website-resources";
import type { OmnidexCategory } from "@/features/omnidex/category";
import type { ShopRow } from "@/features/shops/data";
import type { PriceCurrency, PurchaseQuote } from "@/features/shops/quotes";
import { m } from "@/paraglide/messages.js";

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

export function sortCropOffers(rows: readonly MarketOffer[], ascending: boolean) {
  const direction = ascending ? 1 : -1;
  return [...rows].sort(
    (a, b) => direction * (a.price - b.price) || Number(!!b.visitCode) - Number(!!a.visitCode),
  );
}

export function shopShareHint(item: ShopItem) {
  const posted = m.market_shared_by({ count: item.publisherCount });
  return item.withCodeCount === null
    ? posted
    : posted +
        " · " +
        (item.withCodeCount ? m.market_codes({ count: item.withCodeCount }) : m.market_no_code());
}
