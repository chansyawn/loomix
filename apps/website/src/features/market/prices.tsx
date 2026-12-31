import type { CropItem } from "@loomix/schema/market";
import type { MarketCrop } from "@loomix/schema/website-resources";
import { CurrencyIcon } from "@/features/shops/price-values";
import { m } from "@/paraglide/messages.js";
import { getLocale } from "@/paraglide/runtime.js";
import { HintTooltip } from "@/ui/components/tooltip";
import { cn } from "@/ui/lib/utils";
import { priceChange, type SelectedItem } from "./format";

type CropPrice = Pick<MarketCrop, "regular">;

export function CropPrice({
  crop,
  amount,
  coin = false,
  className,
}: {
  crop: CropPrice;
  amount: number;
  coin?: boolean;
  className?: string;
}) {
  const regular = crop.regular;
  const change = priceChange(amount, regular?.amount);
  const locale = getLocale();
  return (
    <span
      className={cn("inline-flex items-baseline gap-1 whitespace-nowrap tabular-nums", className)}
    >
      {coin && regular && (
        <span className="inline-flex self-center">
          <CurrencyIcon currency={regular.currency} />
        </span>
      )}
      <strong>{amount.toLocaleString(locale)}</strong>
      {change !== undefined && (
        <span
          className={`text-xs font-semibold ${change > 0 ? "text-link" : change < 0 ? "text-destructive" : "text-muted-foreground"}`}
          title={m.market_baseline()}
        >
          <span className="sr-only">{m.market_baseline()} </span>
          {new Intl.NumberFormat(locale, {
            style: "percent",
            signDisplay: "exceptZero",
            maximumFractionDigits: 0,
          }).format(change / 100)}
        </span>
      )}
    </span>
  );
}

export function CodePrice({ quote, crop }: { quote: CropItem; crop: CropPrice }) {
  if (quote.withCodeCount === null) return null;
  const amount = quote.maxPriceWithCode;
  if (amount === null) return m.market_no_code();
  if (amount === quote.maxPrice) return m.market_best_code();
  return (
    <>
      <span>{m.market_code_max()}</span>
      <CropPrice crop={crop} amount={amount} />
    </>
  );
}

export function RangeValue({ range }: { range: NonNullable<MarketCrop["range"]> }) {
  const locale = getLocale();
  return (
    <span className="whitespace-nowrap tabular-nums">
      {range.min.toLocaleString(locale)}–{range.max.toLocaleString(locale)}
    </span>
  );
}

export function OfferMeta({ item, count }: { item: SelectedItem; count: number }) {
  return (
    <>
      <span>
        {item.category === "crops" ? m.market_players({ count }) : m.market_shared_by({ count })}
      </span>
      {item.category === "crops" && item.regular && (
        <>
          <span aria-hidden> · </span>
          <HintTooltip
            label={m.market_regular({ price: item.regular.amount })}
            content={m.market_baseline()}
          />
        </>
      )}
    </>
  );
}
