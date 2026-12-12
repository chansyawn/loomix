import { getLocale } from "@/paraglide/runtime.js";
import { m } from "@/paraglide/messages.js";
import { Astroid, CoinsIcon } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { ResourceImage } from "@/features/resources/resource-image";
import type { shopLocation } from "./location";
import { QuoteTooltip, type QuoteTooltipDetails } from "./quote-tooltip";
import type { PriceCurrency } from "./quotes";
import {
  baseRecycleAmount,
  cookingMasteryMultipliers,
  type RecycleDisplayPrice,
} from "./recycle-price";

const numbers = () => new Intl.NumberFormat(getLocale());
const effectiveMultipliers = () =>
  new Intl.NumberFormat(getLocale(), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  });
const creatureStarBasisPoints = [10_000, 11_000, 13_000] as const;
const creatureStarMultiplierLabels = creatureStarBasisPoints.map((basisPoints) =>
  (basisPoints / 10_000).toFixed(2),
);
const masteryMultipliersText = cookingMasteryMultipliers
  .map((multiplier) => multiplier.toFixed(2))
  .join(" / ");
const [minMastery, , , maxMastery] = cookingMasteryMultipliers;

export type PriceShopLink = ReturnType<typeof shopLocation> & { label: string };

type RecycleValueProps = {
  price: RecycleDisplayPrice;
  currency: PriceCurrency;
  shopLink?: PriceShopLink;
};

function matchesStandardStarMultipliers(amounts: readonly [number, number, number]) {
  return creatureStarBasisPoints.every(
    (basisPoints, index) => Math.round((amounts[0] * basisPoints) / 10_000) === amounts[index],
  );
}

function RecycleStars({ stars }: { stars: number }) {
  return (
    <span role="img" aria-label={m.readable_stars({ stars })} className="flex items-center gap-1">
      {Array.from({ length: stars }, (_, position) => (
        <Astroid
          key={position}
          aria-hidden="true"
          className="size-3.5 shrink-0 fill-current stroke-none"
        />
      ))}
    </span>
  );
}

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
        <ResourceImage image={currency.image} alt="" variant="thumbnail" className="size-full" />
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
  const text = numbers().format(amount);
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

function dishPriceFormula(amounts: number[], multiplier: number, total: number) {
  const terms = amounts.map((amount) => numbers().format(amount)).join(" + ");
  return `R((${terms}) × ${multiplier.toFixed(2)}) = ${numbers().format(total)}`;
}

export function RecycleValue({ price, currency, shopLink }: RecycleValueProps) {
  if (price.kind === "ingredients") {
    const { estimate } = price;
    const text = estimate
      ? estimate.min === estimate.max
        ? numbers().format(estimate.min)
        : `${numbers().format(estimate.min)} ~ ${numbers().format(estimate.max)}`
      : m.price_varies();
    return (
      <span className="inline-flex items-center gap-1 whitespace-nowrap tabular-nums">
        <CurrencyIcon currency={currency} shopLink={shopLink} />
        <QuoteTooltip
          label={
            estimate
              ? m.price_estimate({ amount: text, currency: currency.name })
              : m.price_varies_hint()
          }
          lines={[
            m.price_ingredient_formula(),
            m.price_dish_formula(),
            m.price_rounding(),
            m.ingredient_multipliers({ values: creatureStarMultiplierLabels.join(" / ") }),
            m.mastery_multipliers({ values: masteryMultipliersText }),
            ...(estimate
              ? [
                  m.price_minimum({
                    formula: dishPriceFormula(
                      estimate.slots.map(({ min }) => min),
                      minMastery,
                      estimate.min,
                    ),
                  }),
                  m.price_maximum({
                    formula: dishPriceFormula(
                      estimate.slots.map(({ max }) => max),
                      maxMastery,
                      estimate.max,
                    ),
                  }),
                ]
              : [m.price_no_estimate()]),
          ]}
        >
          <span className="underline decoration-dotted underline-offset-4">{text}</span>
        </QuoteTooltip>
      </span>
    );
  }
  if (price.kind === "base")
    return <Money amount={price.amount} currency={currency} shopLink={shopLink} />;

  const showMultipliers = matchesStandardStarMultipliers(price.amounts);
  return (
    <ul
      aria-label={m.star_recycle_prices()}
      className="inline-flex items-center gap-1.5 whitespace-nowrap"
    >
      {price.amounts.map((amount, index) => {
        const stars = index + 1;
        const tooltip = {
          label: m.price_by_stars({
            stars,
            amount: numbers().format(amount),
            currency: currency.name,
          }),
          lines: [
            <span className="flex items-center gap-2">
              <RecycleStars stars={stars} />
              {showMultipliers ? (
                <span className="tabular-nums">{`×${creatureStarMultiplierLabels[index]}`}</span>
              ) : null}
            </span>,
          ],
        };
        return (
          <li key={stars} className="flex">
            <Money amount={amount} currency={currency} shopLink={shopLink} tooltip={tooltip} />
          </li>
        );
      })}
    </ul>
  );
}

export function CompactRecycleValue({ price, currency, shopLink }: RecycleValueProps) {
  if (price.kind === "ingredients") return <MissingPrice label={m.no_fixed_recycle_price()} />;
  const base = baseRecycleAmount(price);
  if (price.kind === "base") {
    return <Money amount={base} currency={currency} shopLink={shopLink} />;
  }

  const standard = matchesStandardStarMultipliers(price.amounts);
  const tooltip: QuoteTooltipDetails = {
    label: m.price_open_breakdown({ amount: numbers().format(base), currency: currency.name }),
    lines: [
      <span className="grid grid-cols-[max-content_auto_max-content_auto] gap-x-3 gap-y-1 whitespace-nowrap tabular-nums">
        {price.amounts.map((amount, index) => {
          const stars = index + 1;
          const multiplier = standard
            ? `×${creatureStarMultiplierLabels[index]}`
            : base > 0
              ? m.price_approx({ value: effectiveMultipliers().format(amount / base) })
              : "—";
          return (
            <span key={stars} className="col-span-4 grid grid-cols-subgrid items-center">
              <RecycleStars stars={stars} />
              <span className="text-right">{multiplier}</span>
              <span className="col-span-2 grid grid-cols-subgrid items-center gap-x-1">
                <CurrencyIcon currency={currency} />
                <span className="text-right">{numbers().format(amount)}</span>
              </span>
            </span>
          );
        })}
      </span>,
    ],
  };
  return <Money amount={base} currency={currency} shopLink={shopLink} tooltip={tooltip} />;
}

export function MissingPrice({ label }: { label?: string }) {
  return (
    <span className="text-muted-foreground">
      {label && <span className="sr-only">{label}</span>}
      <span aria-hidden={label ? true : undefined}>—</span>
    </span>
  );
}
