import { Astroid, CoinsIcon } from "lucide-react";
import type { RecyclePriceValue } from "@loomix/schema/catalog";
import { ResourceImage } from "@/features/resources/resource-image";
import { QuoteTooltip, type QuoteTooltipDetails } from "./quote-tooltip";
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
  tooltip,
}: {
  amount: number;
  currency: PriceCurrency;
  tooltip?: QuoteTooltipDetails;
}) {
  const text = numbers.format(amount);
  return (
    <span className="inline-flex items-center gap-1 font-semibold tabular-nums">
      <CurrencyIcon currency={currency} />
      {tooltip ? (
        <QuoteTooltip {...tooltip}>
          <span className="underline decoration-dotted underline-offset-4">{text}</span>
        </QuoteTooltip>
      ) : (
        <span>{text}</span>
      )}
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
          <li key={stars}>
            <Money
              amount={amount}
              currency={currency}
              tooltip={{
                label: `${stars} 星，${numbers.format(amount)} ${currency.name}`,
                lines: [
                  <span role="img" aria-label={`${stars} 星`} className="flex items-center gap-1">
                    {Array.from({ length: stars }, (_, position) => (
                      <Astroid
                        key={position}
                        aria-hidden="true"
                        className="size-3.5 shrink-0 fill-current stroke-none"
                      />
                    ))}
                  </span>,
                ],
              }}
            />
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
