import { Link } from "@tanstack/react-router";
import type { RecyclePrice } from "@loomix/schema/catalog";
import type { ReactNode } from "react";
import type { RecycleCurrencies } from "@/features/prices/data";
import { GelianPrice, Money } from "@/features/prices/price-values";
import type { DetailField } from "@/features/wiki-pages/detail-page/field-model";
import type { ShopPurchaseQuotes } from "../data/purchase-quotes";
import { purchaseOffersAnchor, recyclePricesAnchor } from "../entry-location";
import { PurchasePrices } from "../purchase-prices";

export type RecyclePriceDetail = { price: RecyclePrice; currencies: RecycleCurrencies };

function RecyclePrices({ price, currencies }: RecyclePriceDetail) {
  return (
    <div className="grid gap-1.5 py-1">
      {price.gelian && (
        <div className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-muted-foreground">格连商店</span>
          <GelianPrice price={price.gelian} currency={currencies.gelian} />
        </div>
      )}
      {price.neighborWardrobe !== undefined && (
        <div className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-muted-foreground">友邻衣橱</span>
          <Money amount={price.neighborWardrobe} currency={currencies.wardrobe} />
        </div>
      )}
      {price.gelian?.kind === "ingredients" && (
        <p className="text-xs text-muted-foreground">
          按实际使用的食材、用量和食材星级计价，菜谱熟练度也会影响成菜报价。
        </p>
      )}
    </div>
  );
}

export function priceFields(
  id: number,
  quotes: readonly ShopPurchaseQuotes[] | undefined,
  recycle: RecyclePriceDetail | undefined,
): DetailField[] {
  function field(view: "buy" | "recycle", value: ReactNode, fullWidth: boolean): DetailField {
    const label = view === "buy" ? "购买" : "回收";
    return {
      kind: "content",
      label: `${label}价格`,
      anchor: view === "buy" ? purchaseOffersAnchor : recyclePricesAnchor,
      fullWidth,
      value: (
        <div className="min-w-0">
          {value}
          <Link
            to="/prices"
            search={{ item: id, view: view === "buy" ? "buy" : undefined }}
            className="text-xs font-medium text-primary underline-offset-3 hover:underline"
          >
            去{label}查询
          </Link>
        </div>
      ),
    };
  }

  const fields: DetailField[] = [];
  if (quotes?.length) {
    fields.push(field("buy", <PurchasePrices shops={quotes} />, quotes.length > 1));
  }
  if (recycle) fields.push(field("recycle", <RecyclePrices {...recycle} />, true));
  return fields;
}
