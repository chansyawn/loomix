import { m } from "@/paraglide/messages.js";
import type { Shop } from "@loomix/schema/catalog";
import { cn } from "@/ui/lib/utils";
import { CurrencyIcon, Money } from "./price-values";
import { QuoteTooltip } from "./quote-tooltip";
import { formatPurchasePrice, purchasePriceTiers, type PurchaseQuote } from "./quotes";

export function PurchaseQuotes({ quotes, shop }: { quotes: readonly PurchaseQuote[]; shop: Shop }) {
  const glenns = shop.id === "glennsGoods";
  const singleLine = glenns && quotes.every(({ price }) => price.kind === "fixed");
  return (
    <ul
      className={singleLine ? "flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1" : "grid gap-1"}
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
              <span className="type-caption text-muted-foreground">{m.same_day()}</span>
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
            className={cn("flex items-baseline", singleLine ? "shrink-0" : "min-w-0 flex-wrap")}
          >
            {price.kind === "fixed" ? (
              <Money amount={price.amount} currency={currency} tooltip={tooltip} />
            ) : (
              <span className="inline-flex flex-wrap items-center gap-x-1.5">
                <CurrencyIcon currency={currency} />
                {tooltip ? <QuoteTooltip {...tooltip}>{tiers}</QuoteTooltip> : tiers}
              </span>
            )}
            {!glenns && note && (
              <span className="ml-1 type-caption text-muted-foreground">
                {m.parenthetical_note({ note })}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
