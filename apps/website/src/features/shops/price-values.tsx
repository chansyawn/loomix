import { Astroid, CoinsIcon } from "lucide-react";
import type { RecyclePriceValue } from "@loomix/schema/catalog";
import { ResourceImage } from "@/features/resources/resource-image";
import { cn } from "@/ui/lib/utils";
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

export function Money({
  amount,
  currency,
  underlined,
}: {
  amount: number;
  currency: PriceCurrency;
  underlined?: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-1 font-semibold tabular-nums">
      <CurrencyIcon currency={currency} />
      <span className={underlined ? "underline decoration-dotted underline-offset-4" : undefined}>
        {numbers.format(amount)}
      </span>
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
    <ul aria-label="各星级回收价" className="inline-flex items-center gap-1.5 whitespace-nowrap">
      {price.amounts.map((amount, index) => {
        const stars = index + 1;
        return (
          <li key={stars} className="inline-flex items-center gap-0.5 text-sm/5">
            <span className="sr-only">{stars} 星</span>
            <Money amount={amount} currency={currency} />
            <span
              aria-hidden="true"
              className="grid size-3.5 shrink-0 grid-cols-2 grid-rows-2 place-items-center"
            >
              {Array.from({ length: stars }, (_, position) => (
                <Astroid
                  key={position}
                  className={cn(
                    "size-1.5 fill-current stroke-none text-[#8a6834] dark:text-[#efd38d]",
                    (stars < 3 || position === 0) && "col-span-2",
                    stars === 1 && "row-span-2",
                  )}
                />
              ))}
            </span>
          </li>
        );
      })}
    </ul>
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
