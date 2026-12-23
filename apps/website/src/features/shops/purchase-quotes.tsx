import type { ReactNode } from "react";
import { m } from "@/paraglide/messages.js";
import type { Shop } from "@loomix/schema/catalog";
import { cn } from "@/ui/lib/utils";
import { CurrencyIcon, MissingPrice, Money } from "./price-values";
import { QuoteTooltip } from "./quote-tooltip";
import { formatPurchasePrice, purchasePriceTiers, type PurchaseQuote } from "./quotes";

function QuotePrice({ quote, lines }: { quote: PurchaseQuote; lines?: string[] }) {
  const { price, currency } = quote;
  const tooltip = lines?.length
    ? { label: formatPurchasePrice(price, currency.name), lines }
    : undefined;
  if (price.kind === "fixed")
    return <Money amount={price.amount} currency={currency} tooltip={tooltip} />;

  const tiers = (
    <span className="inline-flex flex-wrap items-center gap-x-1.5 tabular-nums">
      <span className="type-caption text-muted-foreground">{m.same_day()}</span>
      {purchasePriceTiers(price).map(({ label, amount }) => (
        <span key={label} className="whitespace-nowrap">
          {label} {amount === 0 ? m.free() : amount}
        </span>
      ))}
    </span>
  );
  return (
    <span className="inline-flex flex-wrap items-center gap-x-1.5">
      <CurrencyIcon currency={currency} />
      {tooltip ? <QuoteTooltip {...tooltip}>{tiers}</QuoteTooltip> : tiers}
    </span>
  );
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
          <QuotePrice
            quote={quote}
            lines={glenns && quote.note ? [...quote.sourceLabels, quote.note] : quote.sourceLabels}
          />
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

export function OfferLine({ source, children }: { source?: ReactNode; children: ReactNode }) {
  return (
    <span
      className={cn(
        "flex min-w-0 flex-col-reverse items-center text-center",
        source &&
          "@xl/page:grid @xl/page:grid-cols-[minmax(0,1.5fr)_minmax(5rem,1fr)] @xl/page:gap-2",
      )}
    >
      {source}
      <span className="min-w-0">{children}</span>
    </span>
  );
}

export function ShopOffers({
  quotes,
  showSource,
}: {
  quotes: readonly PurchaseQuote[];
  showSource: boolean;
}) {
  if (!quotes.length)
    return (
      <OfferLine
        source={
          showSource && (
            <span className="text-start @max-xl/page:hidden">
              <MissingPrice />
            </span>
          )
        }
      >
        <MissingPrice />
      </OfferLine>
    );
  return (
    <ul className="grid gap-1.5">
      {quotes.map((quote) => (
        <li key={quote.id}>
          <OfferLine
            source={
              showSource && (
                <span className="grid min-w-0 type-caption text-balance text-muted-foreground @xl/page:text-start">
                  {quote.sourceLabels.length ? (
                    quote.sourceLabels.map((source, index) => <span key={index}>{source}</span>)
                  ) : (
                    <span className="@max-xl/page:hidden">
                      <MissingPrice />
                    </span>
                  )}
                </span>
              )
            }
          >
            <QuotePrice quote={quote} />
            {quote.note && (
              <span className="block type-caption text-muted-foreground">{quote.note}</span>
            )}
          </OfferLine>
        </li>
      ))}
    </ul>
  );
}
