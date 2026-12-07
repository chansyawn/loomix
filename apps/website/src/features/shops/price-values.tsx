import { Astroid, CoinsIcon } from "lucide-react";
import { Link } from "@tanstack/react-router";
import type { RecyclePriceValue } from "@loomix/schema/catalog";
import { ResourceImage } from "@/features/resources/resource-image";
import type { shopLocation } from "./location";
import { QuoteTooltip, type QuoteTooltipDetails } from "./quote-tooltip";
import type { PriceCurrency } from "./quotes";

const numbers = new Intl.NumberFormat("zh-CN");

export type PriceShopLink = ReturnType<typeof shopLocation> & { label: string };

export function CurrencyIcon({
  currency,
  shopLink,
}: {
  currency: PriceCurrency;
  shopLink?: PriceShopLink;
}) {
  const icon = (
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
  if (!shopLink) return icon;
  const { label, ...location } = shopLink;
  return (
    <Link
      {...location}
      aria-label={label}
      title={label}
      className="inline-flex shrink-0 rounded-sm hover:opacity-75 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      {icon}
    </Link>
  );
}

export function Money({
  amount,
  currency,
  tooltip,
  shopLink,
}: {
  amount: number;
  currency: PriceCurrency;
  tooltip?: QuoteTooltipDetails;
  shopLink?: PriceShopLink;
}) {
  const text = numbers.format(amount);
  return (
    <span className="inline-flex items-center gap-1 tabular-nums">
      <CurrencyIcon currency={currency} shopLink={shopLink} />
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
  shopLink,
}: {
  price: RecyclePriceValue;
  currency: PriceCurrency;
  shopLink?: PriceShopLink;
}) {
  if (price.kind === "ingredients")
    return (
      <span className="inline-flex items-center gap-1">
        {shopLink && <CurrencyIcon currency={currency} shopLink={shopLink} />}
        随用料变化
      </span>
    );
  if (price.kind === "base")
    return <Money amount={price.amount} currency={currency} shopLink={shopLink} />;

  return (
    <ul aria-label="各星级回收价" className="inline-flex items-center gap-1.5 whitespace-nowrap">
      {price.amounts.map((amount, index) => {
        const stars = index + 1;
        return (
          <li key={stars} className="flex">
            <Money
              amount={amount}
              currency={currency}
              shopLink={shopLink}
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
