import { getLocale } from "@/paraglide/runtime.js";
import { m } from "@/paraglide/messages.js";
import { Astroid, CoinsIcon } from "lucide-react";
import type { DishPriceRange } from "@loomix/schema/website-resources";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverTitle,
  PopoverTrigger,
} from "@/ui/components/popover";
import { ResourceImage } from "@/features/resources/resource-image";
import { QuoteTooltip, type QuoteTooltipDetails } from "./quote-tooltip";
import type { PriceCurrency } from "./quotes";
import { cookingMasteryRates } from "@loomix/game/dish-prices";
import { baseSellAmount, type SellDisplayPrice } from "./sell-price";

const numbers = () => new Intl.NumberFormat(getLocale());
const effectiveMultipliers = () =>
  new Intl.NumberFormat(getLocale(), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  });
const creatureStarBasisPoints = [10_000, 11_000, 13_000] as const;
const rateLabel = (basisPoints: number) => effectiveMultipliers().format(basisPoints / 10_000);

type SellValueProps = {
  price: SellDisplayPrice;
  currency: PriceCurrency;
};

function matchesStandardStarMultipliers(amounts: readonly [number, number, number]) {
  return creatureStarBasisPoints.every(
    (basisPoints, index) => Math.round((amounts[0] * basisPoints) / 10_000) === amounts[index],
  );
}

function SellStars({ stars }: { stars: number }) {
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

export function CurrencyIcon({ currency }: { currency: PriceCurrency }) {
  return (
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
}

export function Money({
  amount,
  currency,
  tooltip,
}: {
  amount: number | string;
  currency: PriceCurrency;
  tooltip?: QuoteTooltipDetails;
}) {
  const fixed = typeof amount === "number";
  const value = (
    <span className="inline-flex max-w-full items-center gap-1 tabular-nums">
      <CurrencyIcon currency={currency} />
      <span className={fixed ? "whitespace-nowrap" : "text-center wrap-normal whitespace-normal"}>
        <span data-hint-label>{fixed ? numbers().format(amount) : amount}</span>
      </span>
    </span>
  );
  return tooltip ? <QuoteTooltip {...tooltip}>{value}</QuoteTooltip> : value;
}

function dishPriceText(range?: DishPriceRange) {
  if (!range) return m.price_varies();
  const min = numbers().format(range.min);
  return range.min === range.max ? min : `${min}–${numbers().format(range.max)}`;
}

function dishPriceExplanation(range: DishPriceRange | undefined, detail: boolean) {
  const basis = [m.price_basis()];
  if (!range) basis.push(m.price_no_range());
  else if (range.partial) basis.push(m.price_partial());
  if (!detail || !range) return [...basis, m.price_dish_formula(), m.price_rounding()];

  const rates = cookingMasteryRates(range.masteryBonuses);
  const formula = (bound: "min" | "max") => {
    const terms = range.slots.map((slot) => numbers().format(slot[bound])).join(" + ");
    const rate = bound === "min" ? Math.min(...rates) : Math.max(...rates);
    return `R((${terms}) × ${rateLabel(rate)}) = ${numbers().format(range[bound])}`;
  };
  return [
    ...basis,
    m.mastery_multipliers({ values: rates.map(rateLabel).join(" / ") }),
    m.price_dish_formula(),
    m.price_minimum({ formula: formula("min") }),
    m.price_maximum({ formula: formula("max") }),
    m.price_rounding(),
  ];
}

function DishSellValue({
  range,
  currency,
  detail,
}: {
  range?: DishPriceRange;
  currency: PriceCurrency;
  detail: boolean;
}) {
  const amount = dishPriceText(range);
  const label = range ? m.price_range({ amount, currency: currency.name }) : m.price_varies_hint();
  const lines = dishPriceExplanation(range, detail);
  if (!detail) return <Money amount={amount} currency={currency} tooltip={{ label, lines }} />;

  return (
    <span className="inline-flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
      {range?.partial && (
        <span className="type-caption text-muted-foreground">{m.price_known_range()}</span>
      )}
      <Popover>
        <PopoverTrigger type="button" aria-label={label}>
          <span className="inline-hint">
            <Money amount={amount} currency={currency} />
          </span>
        </PopoverTrigger>
        <PopoverContent>
          <PopoverTitle className="sr-only">{label}</PopoverTitle>
          <PopoverDescription>
            <span className="grid gap-2 wrap-anywhere tabular-nums">
              {lines.map((line) => (
                <span key={line}>{line}</span>
              ))}
            </span>
          </PopoverDescription>
        </PopoverContent>
      </Popover>
    </span>
  );
}

export function SellValue({
  price,
  currency,
  detail = false,
}: SellValueProps & { detail?: boolean }) {
  if (price.kind === "ingredients")
    return <DishSellValue range={price.range} currency={currency} detail={detail} />;
  if (price.kind === "base") return <Money amount={price.amount} currency={currency} />;

  const showMultipliers = matchesStandardStarMultipliers(price.amounts);
  return (
    <ul
      aria-label={m.star_sell_prices()}
      className="inline-flex flex-wrap items-center gap-1.5 whitespace-nowrap"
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
              <SellStars stars={stars} />
              {showMultipliers ? (
                <span className="tabular-nums">{`×${rateLabel(creatureStarBasisPoints[index]!)}`}</span>
              ) : null}
            </span>,
          ],
        };
        return (
          <li key={stars} className="flex">
            <Money amount={amount} currency={currency} tooltip={tooltip} />
          </li>
        );
      })}
    </ul>
  );
}

export function CompactSellValue({
  price,
  currency,
  shopName,
}: SellValueProps & { shopName: string }) {
  if (price.kind === "ingredients") return <MissingPrice label={m.no_fixed_sell_price()} />;
  const base = baseSellAmount(price);
  const source = `${m.base_sell_price()} · ${shopName}`;
  const amount = numbers().format(base);
  if (price.kind === "base") {
    return (
      <Money
        amount={base}
        currency={currency}
        tooltip={{ label: `${source} · ${amount} ${currency.name}`, lines: [source] }}
      />
    );
  }

  const standard = matchesStandardStarMultipliers(price.amounts);
  const tooltip: QuoteTooltipDetails = {
    label: `${shopName} · ${m.price_open_breakdown({ amount, currency: currency.name })}`,
    lines: [
      source,
      <span className="grid grid-cols-[max-content_auto_max-content_auto] gap-x-3 gap-y-1 whitespace-nowrap tabular-nums">
        {price.amounts.map((amount, index) => {
          const stars = index + 1;
          const multiplier = standard
            ? `×${rateLabel(creatureStarBasisPoints[index]!)}`
            : base > 0
              ? m.price_approx({ value: effectiveMultipliers().format(amount / base) })
              : "—";
          return (
            <span key={stars} className="col-span-4 grid grid-cols-subgrid items-center">
              <SellStars stars={stars} />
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
  return <Money amount={base} currency={currency} tooltip={tooltip} />;
}

export function MissingPrice({ label }: { label?: string }) {
  return (
    <span className="text-muted-foreground">
      {label && <span className="sr-only">{label}</span>}
      <span aria-hidden={label ? true : undefined}>—</span>
    </span>
  );
}
