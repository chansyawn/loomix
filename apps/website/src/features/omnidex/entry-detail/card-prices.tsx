import type { CardPriceIndex } from "./card-price-data";
import { ItemPurchasePrices, ItemRecyclePrices } from "./price-fields";

export function CardPrices({
  id,
  name,
  prices,
}: {
  id: number;
  name: string;
  prices?: CardPriceIndex;
}) {
  const entry = prices?.[id];
  if (!entry) return null;
  const { purchase, recycle } = entry;
  return (
    <dl className="grid min-w-0 gap-1.5 text-left text-sm">
      {purchase?.length ? (
        <div className="grid min-w-0 gap-0.5">
          <dt className="text-xs text-muted-foreground">购买报价</dt>
          <dd className="min-w-0">
            <ItemPurchasePrices name={name} quotes={purchase} />
          </dd>
        </div>
      ) : null}
      {recycle.length > 0 && (
        <div className="grid min-w-0 gap-0.5">
          <dt className="text-xs text-muted-foreground">回收价格</dt>
          <dd className="min-w-0">
            <ItemRecyclePrices name={name} quotes={recycle} />
          </dd>
        </div>
      )}
    </dl>
  );
}
