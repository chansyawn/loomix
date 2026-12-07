import { CoinsIcon } from "lucide-react";
import type { RecyclePriceValue } from "@loomix/schema/catalog";
import { ResourceImage } from "@/features/resources/resource-image";
import type { PriceCurrency } from "./quotes";

const numbers = new Intl.NumberFormat("zh-CN");

export function CurrencyIcon({ currency }: { currency: PriceCurrency }) {
  return (
    <span
      role="img"
      aria-label={currency.name}
      className="inline-flex size-4 shrink-0 items-center"
    >
      {currency.image ? (
        <ResourceImage image={currency.image} name="" variant="thumbnail" className="size-full" />
      ) : (
        <CoinsIcon aria-hidden="true" className="size-3.5" />
      )}
    </span>
  );
}

export function Money({ amount, currency }: { amount: number; currency: PriceCurrency }) {
  return (
    <span className="inline-flex items-center gap-1 font-semibold tabular-nums">
      <CurrencyIcon currency={currency} />
      {numbers.format(amount)}
    </span>
  );
}

export function RecycleValue({
  price,
  currency,
}: {
  price: RecyclePriceValue;
  currency: PriceCurrency;
}) {
  if (price.kind === "ingredients") return <span>随用料变化</span>;
  if (price.kind === "base") return <Money amount={price.amount} currency={currency} />;

  return (
    <div className="@container/recycle-price flex w-37 max-w-full items-center gap-1 tabular-nums">
      <span className="sr-only shrink-0 @min-[6.75rem]/recycle-price:not-sr-only @min-[6.75rem]/recycle-price:flex">
        <CurrencyIcon currency={currency} />
      </span>
      <div className="grid min-w-0 flex-1 grid-cols-3">
        {price.amounts.map((amount, index) => (
          <span key={index} className="grid justify-items-center gap-0.5 whitespace-nowrap">
            <span className="text-[0.6875rem]/3 text-muted-foreground">{index + 1} 星</span>
            <span className="text-sm/4 font-semibold">{numbers.format(amount)}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

export const dishRecycleRule = "按实际使用的食材、用量和食材星级计价，菜谱熟练度也会影响成菜报价。";

export function MissingPrice() {
  return (
    <span aria-label="无报价" className="text-muted-foreground">
      —
    </span>
  );
}
