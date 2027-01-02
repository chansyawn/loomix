import { m } from "@/paraglide/messages.js";
import type { Shop } from "@loomix/schema/catalog";
import { cn } from "@/ui/lib/utils";
import { CurrencyIcon, MissingPrice, Money } from "./price-values";
import { QuoteTooltip, type QuoteTooltipDetails } from "./quote-tooltip";
import {
  formatPurchasePrice,
  purchasePriceTiers,
  purchaseSourceLabels,
  type PurchaseQuote,
} from "./quotes";

function QuotePrice({
  quote,
  shop,
  includeNote = false,
}: {
  quote: PurchaseQuote;
  shop: Shop;
  includeNote?: boolean;
}) {
  const { price, currency, note } = quote;
  const sourceLabels = purchaseSourceLabels(shop, quote.sources);
  const lines = includeNote && note ? [...sourceLabels, note] : sourceLabels;
  let tooltip: QuoteTooltipDetails | undefined;
  if (lines.length) {
    const label = formatPurchasePrice(price, currency.name);
    tooltip = {
      label: sourceLabels.length ? m.with_detail({ label, detail: m.quote_source() }) : label,
      lines,
    };
  }
  if (price.kind === "fixed")
    return <Money amount={price.amount} currency={currency} tooltip={tooltip} />;

  const tiers = (
    <span className="inline-flex flex-wrap items-baseline gap-x-1.5 tabular-nums">
      <CurrencyIcon currency={currency} />
      <span className="type-caption text-muted-foreground">{m.same_day()}</span>
      {purchasePriceTiers(price).map(({ label, amount }) => (
        <span key={label} className="whitespace-nowrap">
          {label} <span data-hint-label>{amount === 0 ? m.free() : amount}</span>
        </span>
      ))}
    </span>
  );
  return tooltip ? <QuoteTooltip {...tooltip}>{tiers}</QuoteTooltip> : tiers;
}

export function PurchaseQuotes({ quotes, shop }: { quotes: readonly PurchaseQuote[]; shop: Shop }) {
  const glenns = shop.id === "glennsGoods";
  const singleLine = glenns && quotes.every(({ price }) => price.kind === "fixed");
  return (
    <ul
      className={singleLine ? "flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1" : "grid gap-1"}
    >
      {quotes.map((quote) => (
        <li
          key={quote.id}
          className={cn("flex items-baseline", singleLine ? "shrink-0" : "min-w-0 flex-wrap")}
        >
          <QuotePrice quote={quote} shop={shop} includeNote={glenns} />
          {!glenns && quote.note && (
            <span className="ml-1 type-caption text-muted-foreground">
              {m.parenthetical_note({ note: quote.note })}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

export function ShopOffers({ quotes, shop }: { quotes: readonly PurchaseQuote[]; shop: Shop }) {
  if (!quotes.length) return <MissingPrice />;
  return (
    <ul className="@container/offers -mx-2 -my-1 flex items-center justify-center-safe gap-1.5 overflow-x-auto p-1 @xs/page:gap-2 @sm/page:gap-3">
      {quotes.map((quote) => (
        <li
          key={quote.id}
          className="max-w-full shrink-0 @max-[7.25rem]/offers:not-only:type-caption"
        >
          <QuotePrice quote={quote} shop={shop} />
          {quote.note && (
            <span className="block type-caption text-muted-foreground">{quote.note}</span>
          )}
        </li>
      ))}
    </ul>
  );
}
