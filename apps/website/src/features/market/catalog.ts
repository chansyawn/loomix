import type { Catalog, ItemOf } from "@loomix/schema/catalog";
import type { MarketCrop } from "@loomix/schema/website-resources";
import { defaultShopId } from "@/features/shops/location";
import {
  indexItemSellQuotes,
  type ResolveImage,
  type ShopSellQuote,
} from "@/features/shops/quotes";

export function regularCropPrice(quotes: readonly ShopSellQuote[] | undefined) {
  const quote = quotes?.find(({ shop }) => shop.id === defaultShopId);
  if (quote?.price.kind === "base") return { amount: quote.price.amount, currency: quote.currency };
}

// 首页和菜市共用作物小表，单次加载不需要整份植物图鉴或商店资料。
export function projectMarketCrops(catalog: Catalog, image: ResolveImage): MarketCrop[] {
  const crops = catalog.items.filter(
    (item): item is ItemOf<"plant"> => item.kind === "plant" && item.plantType === "crop",
  );
  const prices = indexItemSellQuotes(catalog, new Set(crops.map((item) => item.id)), image);
  return crops.map((item) => ({
    id: item.id,
    name: item.name,
    image: image(item.image),
    range: item.marketPriceRange,
    regular: regularCropPrice(prices.get(item.id)),
  }));
}
