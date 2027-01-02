import type { SelectedItem } from "@/features/market/format";
import { dailyMarketCategory } from "@loomix/schema/market/catalog";
import { dailyShopCurrency } from "@/features/market/selection";
import { regularCropPrice } from "@/features/market/catalog";
import { RangeValue } from "@/features/market/prices";
import { InlineMarket } from "@/features/market/inline";
import type { OmnidexDetailDocument } from "./document";
import { m } from "@/paraglide/messages.js";
import { Link } from "@tanstack/react-router";
import type { Shop } from "@loomix/schema/catalog";
import { ChevronRightIcon } from "lucide-react";
import type { ReactNode } from "react";
import { defaultShopId, purchaseShopLocation, shopLocation } from "@/features/shops/location";
import { CurrencyIcon, SellValue } from "@/features/shops/price-values";
import { PurchaseQuotes } from "@/features/shops/purchase-quotes";
import type { ShopSellQuote } from "@/features/shops/quotes";
import type { DetailField } from "@/features/wiki-pages/detail-page/field-model";
import type { ShopPurchaseQuotes } from "../data/purchase-quotes";
import { purchaseOffersAnchor, sellPricesAnchor } from "../entry-location";

function ShopQuote({
  shop,
  name,
  market,
  children,
}: {
  shop: Shop | ShopPurchaseQuotes;
  name: string;
  market?: SelectedItem;
  children: ReactNode;
}) {
  const location =
    "prices" in shop
      ? purchaseShopLocation(shop.id, name, shop.prices)
      : shopLocation(shop.id, name);
  const quote = (
    <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
      {children}
      <Link
        {...location}
        aria-label={m.search_in_shop({ shop: shop.name, item: name })}
        className="arrow-link type-caption"
      >
        {shop.name}
        <ChevronRightIcon aria-hidden />
      </Link>
    </div>
  );
  if (!market || shop.id !== defaultShopId) return quote;
  return <InlineMarket item={market}>{quote}</InlineMarket>;
}

export function paymentShopFields(shops: readonly Shop[], giftariumCount = 0): DetailField[] {
  if (!shops.length) return [];
  return [
    {
      kind: "content",
      label: m.applicable_shops(),
      anchor: giftariumCount ? "voucher-offers" : undefined,
      highlightAnchor: true,
      wide: true,
      value: (
        <ul className="flex flex-wrap gap-x-3 gap-y-1 py-1">
          {shops.map((shop) => (
            <li key={shop.id}>
              <Link {...shopLocation(shop.id)} className="arrow-link">
                <span>
                  {shop.name}
                  {shop.id === "giftarium" &&
                    giftariumCount > 0 &&
                    ` · ${m.shop_offer_count({ count: giftariumCount })}`}
                </span>
                <ChevronRightIcon aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      ),
    },
  ];
}

export function ItemPurchasePrices({
  name,
  quotes,
  market,
}: {
  name: string;
  quotes: readonly ShopPurchaseQuotes[];
  market?: SelectedItem;
}) {
  return (
    <div className="-mx-1 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 px-1 py-0.5">
      {quotes.map((shop) => (
        <ShopQuote key={shop.id} shop={shop} name={name} market={market}>
          <PurchaseQuotes quotes={shop.prices} shop={shop} />
        </ShopQuote>
      ))}
    </div>
  );
}

export function ItemSellPrices({
  name,
  quotes,
  market,
}: {
  name: string;
  quotes: readonly ShopSellQuote[];
  market?: SelectedItem;
}) {
  return (
    <div className="-mx-1 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 px-1 py-0.5">
      {quotes.map(({ shop, price, currency }) => (
        <ShopQuote key={shop.id} shop={shop} name={name} market={market}>
          <SellValue price={price} currency={currency} detail />
        </ShopQuote>
      ))}
    </div>
  );
}

export function priceFields(
  { name, id, category, crop, marketPriceRange }: OmnidexDetailDocument["entry"],
  quotes: readonly ShopPurchaseQuotes[] | undefined,
  sell: readonly ShopSellQuote[] | undefined,
  image: string | null,
): DetailField[] {
  const fields: DetailField[] = [];
  if (quotes?.length) {
    const prices = quotes[0].prices;
    const currency = dailyShopCurrency(quotes);
    const market = currency && dailyMarketCategory(category);
    fields.push({
      kind: "content",
      label: m.purchase_offer(),
      anchor: purchaseOffersAnchor,
      highlightAnchor: true,
      wide:
        quotes.length > 1 ||
        !!market ||
        prices.length > 1 ||
        prices[0]?.price.kind !== "fixed" ||
        Boolean(prices[0]?.note),
      value: (
        <ItemPurchasePrices
          name={name}
          quotes={quotes}
          market={market && { id, name, image, category: market, currency }}
        />
      ),
    });
  }
  const regular = crop ? regularCropPrice(sell) : undefined;
  if (sell?.length) {
    fields.push({
      kind: "content",
      label: m.sell_price(),
      anchor: sellPricesAnchor,
      highlightAnchor: true,
      wide: sell.length > 1 || sell[0].price.kind !== "base",
      value: (
        <ItemSellPrices
          name={name}
          quotes={sell}
          market={
            crop
              ? { id, name, image, category: "crops", regular, range: marketPriceRange }
              : undefined
          }
        />
      ),
    });
  }
  if (marketPriceRange) {
    fields.push({
      kind: "content",
      label: m.market_crop_range(),
      hint: m.market_range_hint(),
      value: (
        <span className="inline-flex items-baseline gap-1">
          {regular && <CurrencyIcon currency={regular.currency} />}
          <RangeValue range={marketPriceRange} />
        </span>
      ),
    });
  }
  return fields;
}
