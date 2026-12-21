import { ArrowDownIcon, ArrowUpIcon, ListOrderedIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { Button } from "@/ui/components/button";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/ui/components/select";
import { listSort, tableSorting, type ListSort } from "./sort";

export type SortControlProps = {
  value: ListSort;
  options: Record<string, string>;
  onChange?: (sort: ListSort) => void;
};

export function SortControl({
  label,
  value,
  options,
  onChange,
  disabled,
}: SortControlProps & { label: string; disabled?: boolean }) {
  const [current] = tableSorting(value);
  const Icon = current?.desc ? ArrowDownIcon : ArrowUpIcon;
  const action = current?.desc ? m.ascending() : m.descending();
  const field = options[current?.id ?? "original"];
  return (
    <div className="flex max-w-full min-w-0 items-center gap-1">
      <Select
        items={options}
        value={current?.id ?? "original"}
        disabled={disabled}
        onValueChange={(id) => {
          if (id) onChange?.(listSort([{ id, desc: current?.desc ?? false }]));
        }}
      >
        <SelectTrigger
          aria-label={label}
          aria-description={field}
          title={field}
          className="min-w-0 flex-1 @max-2xl/toolbar:justify-center @max-2xl/toolbar:[&>svg:last-child]:hidden"
        >
          <ListOrderedIcon aria-hidden="true" className="hidden @max-2xl/toolbar:block" />
          <SelectValue className="@max-2xl/toolbar:sr-only" />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {Object.entries(options).map(([id, text]) => (
              <SelectItem key={id} value={id}>
                {text}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
      {current && (
        <Button
          iconOnly
          disabled={disabled}
          aria-label={m.filter_chip({ group: field, value: action })}
          title={action}
          onClick={() => onChange?.(listSort([{ ...current, desc: !current.desc }]))}
        >
          <Icon />
        </Button>
      )}
    </div>
  );
}
