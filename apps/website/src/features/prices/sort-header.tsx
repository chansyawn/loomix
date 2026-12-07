import { useRef, useState } from "react";
import { ArrowDownIcon, ArrowDownUpIcon, ArrowUpIcon } from "lucide-react";
import { Button } from "@/ui/components/button";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/ui/components/popover";
import { TableHead } from "@/ui/components/table";
import { priceDirections, type PriceDirection, type PriceSort } from "./query";

export type PriceSortState = { sort: PriceSort; direction: PriceDirection };
export type SortChange = (sort: PriceSortState) => void;
export type PriceSortOption = { sort: PriceSort; label: string };

const directions = {
  asc: { label: "升序", icon: ArrowUpIcon },
  desc: { label: "降序", icon: ArrowDownIcon },
};

const labelClass = "inline-flex items-center gap-0.5 text-left text-xs sm:gap-1 sm:text-sm";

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
  sort: PriceSort;
  selection: PriceSortState;
  onSort: SortChange;
}) {
  const direction = selection.sort === sort ? selection.direction : undefined;
  return (
    <TableHead scope="col" aria-sort={ariaSort(direction)} className="whitespace-normal">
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

export function PickSortHeader({
  label,
  hint,
  options,
  selection,
  onSort,
}: {
  label: string;
  hint: string;
  options: readonly PriceSortOption[];
  selection: PriceSortState;
  onSort: SortChange;
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const active = options.find(({ sort }) => sort === selection.sort);
  const direction = active ? selection.direction : undefined;
  return (
    <TableHead scope="col" aria-sort={ariaSort(direction)} className="whitespace-normal">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          ref={trigger}
          className="min-h-8 max-w-full"
          aria-label={
            active ? `${label}，${active.label}${directions[selection.direction].label}` : label
          }
          disabled={!options.length}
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
                <span className="text-sm">{option.label}</span>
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
        <span aria-hidden="true" className="block text-[0.67rem] text-muted-foreground">
          {active.label}
        </span>
      )}
    </TableHead>
  );
}
