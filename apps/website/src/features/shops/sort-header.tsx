import { m } from "@/paraglide/messages.js";
import { useRef, useState } from "react";
import { ArrowDownIcon, ArrowUpIcon } from "lucide-react";
import { SortLabel, sortTriggerClass } from "@/features/wiki-pages/list-page/sort-label";
import { Button } from "@/ui/components/button";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/ui/components/popover";
import { TableHead } from "@/ui/components/table";
import { OfferLine } from "./purchase-quotes";
import { CurrencyIcon } from "./price-values";
import {
  priceDirections,
  type PriceDirection,
  type PriceSort,
  type PriceSortOption,
} from "./query";

export type PriceSortState = { sort: PriceSort; direction: PriceDirection };
export type SortChange = (sort: PriceSortState) => void;

const directions = {
  asc: {
    icon: ArrowUpIcon,
    get label() {
      return m.ascending();
    },
  },
  desc: {
    icon: ArrowDownIcon,
    get label() {
      return m.descending();
    },
  },
};

function ariaSort(direction: PriceDirection | undefined) {
  if (direction) return direction === "asc" ? "ascending" : "descending";
}

export function ToggleSortHeader({
  label,
  sort,
  showSource,
  selection,
  onSort,
}: {
  label: string;
  sort: PriceSort | undefined;
  showSource?: boolean;
  selection: PriceSortState;
  onSort: SortChange;
}) {
  const direction = selection.sort === sort ? selection.direction : undefined;
  const control = sort ? (
    <button
      type="button"
      className={sortTriggerClass}
      onClick={() => onSort({ sort, direction: direction === "asc" ? "desc" : "asc" })}
    >
      <SortLabel direction={direction}>{label}</SortLabel>
    </button>
  ) : (
    label
  );
  return (
    <TableHead
      className={sort === "name" ? undefined : "text-center"}
      scope="col"
      aria-sort={ariaSort(direction)}
    >
      {sort === "name" ? (
        control
      ) : (
        <OfferLine source={showSource && <SourceHeading />}>{control}</OfferLine>
      )}
    </TableHead>
  );
}

function SourceHeading() {
  return <span className="text-start @max-xl/page:sr-only">{m.quote_source()}</span>;
}

type PriceSortHeaderProps = {
  label: string;
  hint: string;
  showSource: boolean;
  options: readonly PriceSortOption[];
  selection: PriceSortState;
  onSort: SortChange;
};

export function PriceSortHeader({
  label,
  hint,
  showSource,
  options,
  selection,
  onSort,
}: PriceSortHeaderProps) {
  if (options.length <= 1)
    return (
      <ToggleSortHeader
        showSource={showSource}
        label={label}
        sort={options[0]?.sort}
        selection={selection}
        onSort={onSort}
      />
    );
  return (
    <PickSortHeader
      showSource={showSource}
      label={label}
      hint={hint}
      options={options}
      selection={selection}
      onSort={onSort}
    />
  );
}

function SortBasis({ option }: { option: PriceSortOption }) {
  return option.currency ? <CurrencyIcon currency={option.currency} /> : option.label;
}

function PickSortHeader({
  label,
  hint,
  showSource,
  options,
  selection,
  onSort,
}: PriceSortHeaderProps) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const active = options.find(({ sort }) => sort === selection.sort);
  const direction = active ? selection.direction : undefined;
  return (
    <TableHead className="text-center" scope="col" aria-sort={ariaSort(direction)}>
      <OfferLine source={showSource && <SourceHeading />}>
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger
            ref={trigger}
            className={sortTriggerClass}
            aria-label={
              active ? `${label}，${active.label}${directions[selection.direction].label}` : label
            }
          >
            <SortLabel direction={direction}>{label}</SortLabel>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-56" finalFocus={trigger}>
            <PopoverTitle>{hint}</PopoverTitle>
            <div className="grid gap-1.5">
              {options.map((option) => (
                <div
                  key={option.sort}
                  className="grid grid-cols-[1fr_auto_auto] items-center gap-1 px-1"
                >
                  <span className="inline-flex items-center type-body">
                    <SortBasis option={option} />
                  </span>
                  {priceDirections.map((nextDirection) => {
                    const { label: directionLabel, icon: Icon } = directions[nextDirection];
                    const selected = selection.sort === option.sort && nextDirection === direction;
                    return (
                      <Button
                        key={nextDirection}
                        iconOnly
                        aria-label={`${option.label}${directionLabel}`}
                        aria-pressed={selected}
                        onClick={() => {
                          onSort({ sort: option.sort, direction: nextDirection });
                          setOpen(false);
                        }}
                      >
                        <Icon aria-hidden="true" />
                      </Button>
                    );
                  })}
                </div>
              ))}
            </div>
          </PopoverContent>
        </Popover>
        {active && (
          <span
            aria-hidden="true"
            className="flex justify-center type-caption text-muted-foreground"
          >
            <SortBasis option={active} />
          </span>
        )}
      </OfferLine>
    </TableHead>
  );
}
