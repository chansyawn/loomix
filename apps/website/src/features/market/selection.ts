import { dailyCurrency, dailyMarketCategory } from "@loomix/schema/market/catalog";
import type { ShopPurchaseQuotes } from "@/features/omnidex/data/purchase-quotes";
import type { ShopRow } from "@/features/shops/data";
import { defaultShopId } from "../shops/location.ts";

export function shopMarketCategory(row: ShopRow) {
  if (dailyCurrency(row.purchase)) return dailyMarketCategory(row.category);
}

export function dailyShopCurrency(shops: readonly ShopPurchaseQuotes[]) {
  const shop = shops.find(({ id }) => id === defaultShopId);
  return shop && dailyCurrency(shop.prices);
}
