import { m } from "@/paraglide/messages.js";
import type { Shop } from "@loomix/schema/catalog";
import { cn } from "@/ui/lib/utils";
import { CurrencyIcon, Money, type PriceShopLink } from "./price-values";
import { QuoteTooltip } from "./quote-tooltip";
import { formatPurchasePrice, purchasePriceTiers, type PurchaseQuote } from "./quotes";

export function PurchaseQuotes({
  quotes,
  shop,
  shopLink,
}: {
  quotes: readonly PurchaseQuote[];
  shop: Shop;
  shopLink?: PriceShopLink;
}) {
  const glenns = shop.id === "glennsGoods";
  const singleLine = glenns && quotes.every(({ price }) => price.kind === "fixed");
  return (
    <ul
      className={
        shopLink
          ? "flex shrink-0 flex-nowrap items-center gap-x-3 whitespace-nowrap"
          : singleLine
            ? "flex flex-nowrap items-center gap-x-3 whitespace-nowrap"
            : "grid gap-1"
      }
    >
      {quotes.map(({ id, price, note, currency, sourceLabels }) => {
        const lines = [...sourceLabels];
        if (glenns && note) lines.push(note);
        const tooltip =
          lines.length > 0
            ? { label: formatPurchasePrice(price, currency.name), lines }
            : undefined;
        const tiers =
          price.kind === "dailyPurchaseCount" ? (
            <span className="inline-flex flex-wrap items-center gap-x-1.5 tabular-nums">
              <span className="text-xs text-muted-foreground">{m.same_day()}</span>
              {purchasePriceTiers(price).map(({ label, amount }) => (
                <span key={label} className="whitespace-nowrap">
                  {label} {amount === 0 ? m.free() : amount}
                </span>
              ))}
            </span>
          ) : null;
        return (
          <li
            key={id}
            className={cn(
              "flex items-baseline",
              shopLink || singleLine ? "shrink-0" : "min-w-0 flex-wrap",
            )}
          >
            {price.kind === "fixed" ? (
              <Money
                amount={price.amount}
                currency={currency}
                tooltip={tooltip}
                shopLink={shopLink}
              />
            ) : (
              <span
                className={
                  shopLink
                    ? "inline-flex items-center gap-x-1.5"
                    : "inline-flex flex-wrap items-center gap-x-1.5"
                }
              >
                <CurrencyIcon currency={currency} shopLink={shopLink} />
                {tooltip ? <QuoteTooltip {...tooltip}>{tiers}</QuoteTooltip> : tiers}
              </span>
            )}
            {!glenns && note && (
              <span className="ml-1 text-xs text-muted-foreground">
                {m.parenthetical_note({ note })}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
