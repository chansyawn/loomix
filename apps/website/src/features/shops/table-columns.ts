import { m } from "@/paraglide/messages.js";
import type { ShopView } from "./data";

export function shopColumns({
  hasPurchase,
  hasSell,
  multipleOffers,
  market,
}: Pick<ShopView, "hasPurchase" | "hasSell"> & { multipleOffers: boolean; market?: boolean }) {
  const buy = m.shop_purchase_price();
  const sell = m.shop_sell_price();
  const compact = buy.length <= 3 && sell.length <= 3;
  const sizes = compact
    ? { name: 118, purchase: 84, sell: 76 }
    : { name: 176, purchase: 132, sell: 132 };
  return [
    { id: "name", header: m.shop_item(), width: sizes.name },
    ...(hasPurchase
      ? [
          {
            id: "purchase",
            header: buy,
            width: multipleOffers ? 140 : sizes.purchase,
            numeric: true,
          },
        ]
      : []),
    ...(market
      ? [
          {
            id: "market",
            className: "max-md:hidden",
            header: m.market_shops(),
            width: compact ? 168 : 220,
          },
        ]
      : []),
    ...(hasSell ? [{ id: "sell", header: sell, width: sizes.sell, numeric: true }] : []),
  ];
}
