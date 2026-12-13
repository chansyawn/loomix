import { m } from "@/paraglide/messages.js";
import { Link } from "@tanstack/react-router";
import type { Shop } from "@loomix/schema/catalog";
import type { ReactNode } from "react";
import { shopLocation } from "@/features/shops/location";
import { SellValue } from "@/features/shops/price-values";
import { PurchaseQuotes } from "@/features/shops/purchase-quotes";
import type { ShopSellQuote } from "@/features/shops/quotes";
import type { DetailField } from "@/features/wiki-pages/detail-page/field-model";
import type { ShopPurchaseQuotes } from "../data/purchase-quotes";
import { purchaseOffersAnchor, sellPricesAnchor } from "../entry-location";

function ShopQuote({ shop, name, children }: { shop: Shop; name: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
      {children}
      <Link
        {...shopLocation(shop.id, name)}
        aria-label={m.search_in_shop({ shop: shop.name, item: name })}
        className="text-xs text-muted-foreground underline-offset-4 hover:underline"
      >
        {shop.name}
      </Link>
    </div>
  );
}

export function paymentShopFields(shops: readonly Shop[]): DetailField[] {
  if (!shops.length) return [];
  return [
    {
      kind: "content",
      label: m.applicable_shops(),
      width: "wide",
      value: (
        <ul className="flex flex-wrap gap-x-3 gap-y-1 py-1">
          {shops.map((shop) => (
            <li key={shop.id}>
              <Link
                {...shopLocation(shop.id)}
                className="text-xs text-primary underline-offset-3 hover:underline"
              >
                {shop.name}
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
}: {
  name: string;
  quotes: readonly ShopPurchaseQuotes[];
}) {
  return (
    <div className="-mx-1 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 p-1">
      {quotes.map((shop) => (
        <ShopQuote key={shop.id} shop={shop} name={name}>
          <PurchaseQuotes quotes={shop.prices} shop={shop} />
        </ShopQuote>
      ))}
    </div>
  );
}

export function ItemSellPrices({
  name,
  quotes,
}: {
  name: string;
  quotes: readonly ShopSellQuote[];
}) {
  return (
    <div className="-mx-1 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 p-1">
      {quotes.map(({ shop, price, currency }) => (
        <ShopQuote key={shop.id} shop={shop} name={name}>
          <SellValue price={price} currency={currency} />
        </ShopQuote>
      ))}
    </div>
  );
}

export function priceFields(
  name: string,
  quotes: readonly ShopPurchaseQuotes[] | undefined,
  sell: readonly ShopSellQuote[] | undefined,
): DetailField[] {
  function field(label: string, anchor: string, value: ReactNode): DetailField {
    return { kind: "content", label, anchor, width: "wide", value };
  }

  const fields: DetailField[] = [];
  if (quotes?.length) {
    fields.push(
      field(
        m.purchase_offer(),
        purchaseOffersAnchor,
        <ItemPurchasePrices name={name} quotes={quotes} />,
      ),
    );
  }
  if (sell?.length) {
    fields.push(
      field(m.sell_price(), sellPricesAnchor, <ItemSellPrices name={name} quotes={sell} />),
    );
  }
  return fields;
}
