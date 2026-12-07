import type { RecyclePriceValue } from "@loomix/schema/catalog";
import { ResourceImage } from "@/features/resources/resource-image";
import type { PriceCurrency } from "./quotes";

const numbers = new Intl.NumberFormat("zh-CN");

export function Money({ amount, currency }: { amount: number; currency: PriceCurrency }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-x-1 tabular-nums">
      <span className="inline-flex items-center gap-1 font-semibold">
        {currency.image && (
          <ResourceImage image={currency.image} name="" variant="thumbnail" className="size-4" />
        )}
        {numbers.format(amount)}
      </span>
      <span className="text-xs text-muted-foreground">{currency.name}</span>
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
    <div className="flex flex-wrap items-baseline gap-x-2 tabular-nums">
      {price.amounts.map((amount, index) => (
        <span key={index} className="inline-flex items-baseline gap-0.5 whitespace-nowrap">
          <span aria-hidden="true" className="text-[0.67rem] text-muted-foreground">
            {index + 1}★
          </span>
          <span className="sr-only">{index + 1} 星</span>
          <span className="font-semibold">{numbers.format(amount)}</span>
        </span>
      ))}
      <span className="text-xs text-muted-foreground">{currency.name}</span>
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
