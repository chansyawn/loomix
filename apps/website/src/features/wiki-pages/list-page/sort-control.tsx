import { ArrowDownIcon, ArrowDownUpIcon, ArrowUpIcon } from "lucide-react";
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
  const Icon = !current ? ArrowDownUpIcon : current.desc ? ArrowDownIcon : ArrowUpIcon;
  const action = current?.desc ? m.ascending() : m.descending();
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
        <SelectTrigger aria-label={label} className="min-w-0 flex-1">
          <SelectValue />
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
      <Button
        variant="secondary"
        size="icon"
        disabled={disabled || !current}
        aria-label={
          current ? m.filter_chip({ group: options[current.id], value: action }) : m.sort_original()
        }
        title={current ? action : undefined}
        onClick={() => {
          if (current) onChange?.(listSort([{ ...current, desc: !current.desc }]));
        }}
      >
        <Icon />
      </Button>
    </div>
  );
}
