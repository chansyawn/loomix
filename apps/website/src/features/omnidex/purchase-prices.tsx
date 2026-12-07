import { ResourceImage } from "@/features/resources/resource-image";
import { QuoteTooltip } from "@/features/shops/quote-tooltip";
import type { ShopPurchaseQuotes } from "./data/purchase-quotes";

function PriceTooltip({
  shop,
  price,
}: {
  shop: ShopPurchaseQuotes;
  price: ShopPurchaseQuotes["prices"][number];
}) {
  const glenns = shop.id === "glennsGoods";
  const note = !glenns && price.note ? `（${price.note}）` : "";
  const lines = [shop.name, ...price.sourceLabels];
  if (shop.paymentNote) lines.push(shop.paymentNote);
  if (glenns && price.note) lines.push(price.note);
  return (
    <QuoteTooltip label={`${price.priceLabel}${note}`} lines={lines}>
      <span className="flex items-center gap-1 text-left tabular-nums">
        {price.currencyImage && (
          <ResourceImage
            image={price.currencyImage}
            name=""
            variant="thumbnail"
            className="size-5 shrink-0"
          />
        )}
        <span>
          <span
            className={
              glenns && price.kind === "fixed"
                ? "underline decoration-dotted underline-offset-4"
                : undefined
            }
          >
            {price.amountLabel}
          </span>
          {note && <span className="text-muted-foreground">{note}</span>}
        </span>
      </span>
    </QuoteTooltip>
  );
}

export function PurchasePrices({ shops }: { shops: readonly ShopPurchaseQuotes[] }) {
  const prices = shops
    .flatMap((shop) => shop.prices.map((price) => ({ shop, price })))
    .sort((left, right) => Number(left.price.note !== null) - Number(right.price.note !== null));
  return (
    <ul className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1">
      {prices.map(({ shop, price }) => (
        <li key={`${shop.id}:${price.key}`} className="flex max-w-full min-w-0">
          <PriceTooltip shop={shop} price={price} />
        </li>
      ))}
    </ul>
  );
}
