import type { MarketCrop } from "@loomix/schema/website-resources";
import { CurrencyIcon } from "@/features/shops/price-values";
import { m } from "@/paraglide/messages.js";
import { numbers, numberFormatter } from "@/features/localization/number";
import { HintTooltip } from "@/ui/components/tooltip";
import { cn } from "@/ui/lib/utils";
import { priceChange, type SelectedItem } from "./format";

const percent = numberFormatter({
  style: "percent",
  signDisplay: "exceptZero",
  maximumFractionDigits: 0,
});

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
  return (
    <span
      className={cn("inline-flex items-baseline gap-1 whitespace-nowrap tabular-nums", className)}
    >
      {coin && regular && <CurrencyIcon currency={regular.currency} />}
      <span>{numbers().format(amount)}</span>
      {change !== undefined && (
        <span
          className={`type-caption ${change > 0 ? "text-link" : change < 0 ? "text-destructive" : "text-muted-foreground"}`}
          title={m.market_baseline()}
        >
          <span className="sr-only">{m.market_baseline()} </span>
          {percent().format(change / 100)}
        </span>
      )}
    </span>
  );
}

export function RangeValue({ range }: { range: NonNullable<MarketCrop["range"]> }) {
  return (
    <span className="whitespace-nowrap tabular-nums">
      {numbers().format(range.min)}–{numbers().format(range.max)}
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
