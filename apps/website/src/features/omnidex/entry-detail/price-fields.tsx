import { dailyCurrency, dailyMarketCategory } from "@/features/market/format";
import { regularCropPrice } from "@/features/market/catalog";
import { RangeValue } from "@/features/market/prices";
import { InlineMarket } from "@/features/market/inline";
import { OfficialLink } from "@/features/market/display";
import type { OmnidexDetailDocument } from "./document";
import { m } from "@/paraglide/messages.js";
import { Link } from "@tanstack/react-router";
import type { Shop } from "@loomix/schema/catalog";
import { ChevronRightIcon } from "lucide-react";
import type { ReactNode } from "react";
import { purchaseShopLocation, shopLocation } from "@/features/shops/location";
import { CurrencyIcon, SellValue } from "@/features/shops/price-values";
import { PurchaseQuotes } from "@/features/shops/purchase-quotes";
import type { ShopSellQuote } from "@/features/shops/quotes";
import type { DetailField } from "@/features/wiki-pages/detail-page/field-model";
import { hasMarketLink, type ShopPurchaseQuotes } from "../data/purchase-quotes";
import { purchaseOffersAnchor, sellPricesAnchor } from "../entry-location";

function ShopQuote({
  shop,
  name,
  children,
}: {
  shop: Shop | ShopPurchaseQuotes;
  name: string;
  children: ReactNode;
}) {
  const purchase = "prices" in shop;
  const location = purchase
    ? purchaseShopLocation(shop.id, name, shop.prices)
    : shopLocation(shop.id, name);
  return (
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
      {purchase && hasMarketLink(shop) && <OfficialLink />}
    </div>
  );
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
  children,
}: {
  name: string;
  quotes: readonly ShopPurchaseQuotes[];
  children?: ReactNode;
}) {
  return (
    <div className="-mx-1 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 p-1">
      {quotes.map((shop) => (
        <ShopQuote key={shop.id} shop={shop} name={name}>
          <PurchaseQuotes quotes={shop.prices} shop={shop} />
        </ShopQuote>
      ))}
      {children}
    </div>
  );
}

export function ItemSellPrices({
  name,
  quotes,
  children,
}: {
  name: string;
  quotes: readonly ShopSellQuote[];
  children?: ReactNode;
}) {
  return (
    <div className="-mx-1 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 p-1">
      {quotes.map(({ shop, price, currency }) => (
        <ShopQuote key={shop.id} shop={shop} name={name}>
          <SellValue price={price} currency={currency} detail />
        </ShopQuote>
      ))}
      {children}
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
    const daily = quotes.find(hasMarketLink);
    const market = daily && dailyMarketCategory(category);
    fields.push({
      kind: "content",
      label: m.purchase_offer(),
      anchor: purchaseOffersAnchor,
      highlightAnchor: true,
      wide:
        quotes.length > 1 ||
        hasMarketLink(quotes[0]) ||
        prices.length > 1 ||
        prices[0]?.price.kind !== "fixed" ||
        Boolean(prices[0]?.note),
      value: (
        <ItemPurchasePrices name={name} quotes={quotes}>
          {market && (
            <InlineMarket
              item={{ id, name, image, category: market, currency: dailyCurrency(daily.prices) }}
            />
          )}
        </ItemPurchasePrices>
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
        <ItemSellPrices name={name} quotes={sell}>
          {crop && (
            <InlineMarket
              item={{ id, name, image, category: "crops", regular, range: marketPriceRange }}
            />
          )}
        </ItemSellPrices>
      ),
    });
  }
  if (marketPriceRange) {
    fields.push({
      kind: "content",
      label: m.market_crop_range(),
      hint: m.market_range_hint(),
      value: (
        <span className="inline-flex items-center gap-1">
          {regular && <CurrencyIcon currency={regular.currency} />}
          <RangeValue range={marketPriceRange} />
        </span>
      ),
    });
  }
  return fields;
}
