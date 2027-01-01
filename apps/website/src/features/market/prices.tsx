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
      className={cn(
        "inline-flex items-baseline gap-1 whitespace-nowrap tabular-nums *:[[role=img]]:self-center",
        className,
      )}
    >
      {coin && regular && <CurrencyIcon currency={regular.currency} />}
      <span>{amount.toLocaleString(locale)}</span>
      {change !== undefined && (
        <span
          className={`type-caption ${change > 0 ? "text-link" : change < 0 ? "text-destructive" : "text-muted-foreground"}`}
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

export function RangeValue({ range }: { range: NonNullable<MarketCrop["range"]> }) {
  const locale = getLocale();
  return (
    <span className="whitespace-nowrap tabular-nums">
      {range.min.toLocaleString(locale)}–{range.max.toLocaleString(locale)}
    </span>
  );
}

export function CropPriceInfo({ item }: { item: SelectedItem }) {
  if (item.category !== "crops") return null;
  return (
    <>
      {item.regular && (
        <HintTooltip
          label={m.market_regular({ price: item.regular.amount })}
          content={m.market_baseline()}
        />
      )}
      {item.range && (
        <span className="inline-flex max-w-full items-center gap-1">
          <HintTooltip label={m.market_range()} content={m.market_range_hint()} />
          <RangeValue range={item.range} />
        </span>
      )}
    </>
  );
}
