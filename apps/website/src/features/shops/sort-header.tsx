import { m } from "@/paraglide/messages.js";
import { useRef, useState } from "react";
import { ArrowDownIcon, ArrowDownUpIcon, ArrowUpIcon } from "lucide-react";
import { Button } from "@/ui/components/button";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/ui/components/popover";
import { TableHead } from "@/ui/components/table";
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
    get label() {
      return m.ascending();
    },
    icon: ArrowUpIcon,
  },
  desc: {
    get label() {
      return m.descending();
    },
    icon: ArrowDownIcon,
  },
};

const labelClass = "inline-flex items-center gap-1 text-left";

function ariaSort(direction: PriceDirection | undefined) {
  if (direction) return direction === "asc" ? "ascending" : "descending";
}

function SortIcon({ direction }: { direction?: PriceDirection }) {
  const Icon = direction ? directions[direction].icon : ArrowDownUpIcon;
  return <Icon aria-hidden="true" className="size-3 shrink-0" />;
}

export function ToggleSortHeader({
  label,
  sort,
  selection,
  onSort,
}: {
  label: string;
  sort: PriceSort | undefined;
  selection: PriceSortState;
  onSort: SortChange;
}) {
  if (!sort)
    return (
      <TableHead scope="col">
        <span className={labelClass}>{label}</span>
      </TableHead>
    );
  const direction = selection.sort === sort ? selection.direction : undefined;
  return (
    <TableHead scope="col" aria-sort={ariaSort(direction)}>
      <button
        type="button"
        className="min-h-8 max-w-full"
        onClick={() => onSort({ sort, direction: direction === "asc" ? "desc" : "asc" })}
      >
        <span className={labelClass}>
          {label}
          <SortIcon direction={direction} />
        </span>
      </button>
    </TableHead>
  );
}

type PriceSortHeaderProps = {
  label: string;
  hint: string;
  options: readonly PriceSortOption[];
  selection: PriceSortState;
  onSort: SortChange;
};

export function PriceSortHeader({ label, hint, options, selection, onSort }: PriceSortHeaderProps) {
  if (options.length <= 1)
    return (
      <ToggleSortHeader
        label={label}
        sort={options[0]?.sort}
        selection={selection}
        onSort={onSort}
      />
    );
  return (
    <PickSortHeader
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

function PickSortHeader({ label, hint, options, selection, onSort }: PriceSortHeaderProps) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const active = options.find(({ sort }) => sort === selection.sort);
  const direction = active ? selection.direction : undefined;
  return (
    <TableHead scope="col" aria-sort={ariaSort(direction)}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          ref={trigger}
          className="min-h-8 max-w-full"
          aria-label={
            active ? `${label}，${active.label}${directions[selection.direction].label}` : label
          }
        >
          <span className={labelClass}>
            {label}
            <SortIcon direction={direction} />
          </span>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-56" finalFocus={trigger}>
          <PopoverTitle>{hint}</PopoverTitle>
          <div className="grid gap-1.5">
            {options.map((option) => (
              <div
                key={option.sort}
                className="grid grid-cols-[1fr_auto_auto] items-center gap-1 px-1"
              >
                <span className="inline-flex items-center text-sm">
                  <SortBasis option={option} />
                </span>
                {priceDirections.map((nextDirection) => {
                  const { label: directionLabel, icon: Icon } = directions[nextDirection];
                  const selected = selection.sort === option.sort && nextDirection === direction;
                  return (
                    <Button
                      key={nextDirection}
                      variant={selected ? "default" : "outline"}
                      size="icon"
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
        <span aria-hidden="true" className="flex text-[0.67rem] text-muted-foreground">
          <SortBasis option={active} />
        </span>
      )}
    </TableHead>
  );
}
