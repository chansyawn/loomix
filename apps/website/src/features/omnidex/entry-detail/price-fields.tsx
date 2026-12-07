import { Link } from "@tanstack/react-router";
import type { Shop } from "@loomix/schema/catalog";
import type { ReactNode } from "react";
import { shopLocation } from "@/features/shops/location";
import { dishRecycleRule, RecycleValue } from "@/features/shops/price-values";
import type { ShopRecycleQuote } from "@/features/shops/quotes";
import type { DetailField } from "@/features/wiki-pages/detail-page/field-model";
import type { ShopPurchaseQuotes } from "../data/purchase-quotes";
import { purchaseOffersAnchor, recyclePricesAnchor } from "../entry-location";
import { PurchasePrices } from "../purchase-prices";

function ShopPriceLink({ shop, itemId }: { shop: Shop; itemId: number }) {
  return (
    <Link
      {...shopLocation(shop.id, itemId)}
      className="text-xs font-medium text-primary underline-offset-3 hover:underline"
    >
      {shop.name}
    </Link>
  );
}

export function priceFields(
  id: number,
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
        "购买价格",
        purchaseOffersAnchor,
        <div className="grid min-w-0 gap-1.5">
          {quotes.map((shop) => (
            <div key={shop.id}>
              <ShopPriceLink shop={shop} itemId={id} />
              <PurchasePrices shops={[shop]} />
            </div>
          ))}
        </div>,
        quotes.length > 1,
      ),
    );
  }
  if (recycle?.length) {
    fields.push(
      field(
        "回收价格",
        recyclePricesAnchor,
        <div className="grid min-w-0 gap-1.5">
          {recycle.map(({ shop, price, currency }) => (
            <div key={shop.id} className="flex flex-wrap items-baseline gap-x-2">
              <ShopPriceLink shop={shop} itemId={id} />
              <RecycleValue price={price} currency={currency} />
            </div>
          ))}
          {recycle.some(({ price }) => price.kind === "ingredients") && (
            <p className="text-xs text-muted-foreground">{dishRecycleRule}</p>
          )}
        </div>,
        true,
      ),
    );
  }
  return fields;
}
