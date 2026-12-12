import { m } from "@/paraglide/messages.js";
import { Link } from "@tanstack/react-router";
import type { Shop } from "@loomix/schema/catalog";
import type { ReactNode } from "react";
import { shopLocation } from "@/features/shops/location";
import { RecycleValue } from "@/features/shops/price-values";
import { PurchaseQuotes } from "@/features/shops/purchase-quotes";
import type { ShopRecycleQuote } from "@/features/shops/quotes";
import type { DetailField } from "@/features/wiki-pages/detail-page/field-model";
import type { ShopPurchaseQuotes } from "../data/purchase-quotes";
import { purchaseOffersAnchor, recyclePricesAnchor } from "../entry-location";

function priceShopLink(shop: Shop, name: string) {
  return {
    ...shopLocation(shop.id, name),
    label: m.search_in_shop({ shop: shop.name, item: name }),
  };
}

export function paymentShopFields(shops: readonly Shop[]): DetailField[] {
  if (!shops.length) return [];
  return [
    {
      kind: "content",
      label: m.applicable_shops(),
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
    <div className="-mx-1 flex max-w-full min-w-0 flex-nowrap items-center gap-3 overflow-x-auto p-1">
      {quotes.map((shop) => (
        <PurchaseQuotes
          key={shop.id}
          quotes={shop.prices}
          shop={shop}
          shopLink={priceShopLink(shop, name)}
        />
      ))}
    </div>
  );
}

export function ItemRecyclePrices({
  name,
  quotes,
}: {
  name: string;
  quotes: readonly ShopRecycleQuote[];
}) {
  return (
    <div className="-mx-1 flex max-w-full min-w-0 flex-nowrap items-center gap-3 overflow-x-auto p-1 whitespace-nowrap">
      {quotes.map(({ shop, price, currency }) => (
        <RecycleValue
          key={shop.id}
          price={price}
          currency={currency}
          shopLink={priceShopLink(shop, name)}
        />
      ))}
    </div>
  );
}

export function priceFields(
  name: string,
  quotes: readonly ShopPurchaseQuotes[] | undefined,
  recycle: readonly ShopRecycleQuote[] | undefined,
): DetailField[] {
  function field(label: string, anchor: string, value: ReactNode, fullWidth: boolean): DetailField {
    return { kind: "content", label, anchor, fullWidth, value };
  }

  const fields: DetailField[] = [];
  if (quotes?.length) {
    fields.push(
      field(
        m.purchase_offer(),
        purchaseOffersAnchor,
        <ItemPurchasePrices name={name} quotes={quotes} />,
        quotes.length > 1,
      ),
    );
  }
  if (recycle?.length) {
    fields.push(
      field(
        m.recycle_price(),
        recyclePricesAnchor,
        <ItemRecyclePrices name={name} quotes={recycle} />,
        true,
      ),
    );
  }
  return fields;
}
