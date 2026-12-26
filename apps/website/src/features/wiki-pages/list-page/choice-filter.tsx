import { useId } from "react";
import { m } from "@/paraglide/messages.js";
import { FieldChoice, FieldLegend, FieldSet } from "@/ui/components/field";
import { RadioGroup, RadioGroupItem } from "@/ui/components/radio-group";
import { ScrollStrip } from "@/ui/components/scroll-strip";
import { ToggleGroup, ToggleGroupItem } from "@/ui/components/toggle-group";
import {
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from "@/ui/components/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/ui/components/select";
import type { FilterChip } from "./filter-summary";
import { ListFilterButton } from "./filter-button";
import { FilterCount } from "./filter-count";

export type ListChoice<Value extends string = string> = { value: Value; label: string };

export function choiceFilterChips(choice: {
  label: string | undefined;
  clear: () => void;
}): FilterChip[] {
  return choice.label ? [{ key: "choice", label: choice.label, remove: choice.clear }] : [];
}

function choiceDisabled(
  counts: ReadonlyMap<string, number> | undefined,
  selected: string,
  value: string,
) {
  return !!value && selected !== value && !!counts && !counts.get(value);
}

interface ChoiceProps<Value extends string = string> {
  label: string;
  allLabel?: string;
  options: readonly ListChoice<Value>[];
  counts?: ReadonlyMap<string, number>;
  value: Value | "";
  onChange?: (value: Value | "") => void;
  disabled?: boolean;
}

export function ListChoiceFilter(props: ChoiceProps) {
  return (
    <>
      <ListChoiceSelect {...props} inToolbar />
      <ListChoiceToggle {...props} inToolbar />
    </>
  );
}

export function ListChoiceRadios<Value extends string>({
  label,
  allLabel,
  columns = 2,
  options,
  counts,
  value,
  onChange,
  onReselect,
  disabled,
}: ChoiceProps<Value> & { columns?: 1 | 2; onReselect?: () => void }) {
  const labelId = useId();
  return (
    <RadioGroup
      render={<FieldSet />}
      aria-labelledby={labelId}
      className={columns === 1 ? "-mx-2 grid-cols-1" : "-mx-2 @sm/filter:grid-cols-2"}
      value={value}
      onValueChange={onChange}
      disabled={disabled}
    >
      <FieldLegend id={labelId} variant="label" className="mx-2 mb-1">
        {label}
      </FieldLegend>
      {[{ value: "", label: allLabel ?? m.scope_all() }, ...options].map((option) => {
        const unavailable = disabled || choiceDisabled(counts, value, option.value);
        // 从组外清除筛选时，Tab 入口也要跟随选中项回到「全部」。
        const tabIndex = value === option.value ? 0 : -1;
        return (
          <FieldChoice
            key={option.value}
            disabled={unavailable}
            onClick={!unavailable && option.value === value ? onReselect : undefined}
            control={
              <RadioGroupItem value={option.value} disabled={unavailable} tabIndex={tabIndex} />
            }
          >
            <span className="min-w-0 text-balance">{option.label}</span>
            <FilterCount count={counts && (counts.get(option.value) ?? 0)} />
          </FieldChoice>
        );
      })}
    </RadioGroup>
  );
}

export function ListChoiceMenuGroup({ label, options, counts, value, onChange }: ChoiceProps) {
  return (
    <DropdownMenuGroup>
      <DropdownMenuLabel>{label}</DropdownMenuLabel>
      <DropdownMenuRadioGroup
        aria-label={label}
        value={value}
        onValueChange={(next: unknown) => {
          if (typeof next === "string") onChange?.(next);
        }}
      >
        {[{ value: "", label: m.scope_all() }, ...options].map((item) => (
          <DropdownMenuRadioItem
            key={item.value}
            value={item.value}
            disabled={choiceDisabled(counts, value, item.value)}
          >
            {item.label}
            <FilterCount count={counts && (counts.get(item.value) ?? 0)} />
          </DropdownMenuRadioItem>
        ))}
      </DropdownMenuRadioGroup>
    </DropdownMenuGroup>
  );
}

export function ListChoiceSelect({
  label,
  allLabel,
  options,
  counts,
  value,
  onChange,
  disabled,
  inToolbar,
}: ChoiceProps & { inToolbar?: boolean }) {
  const items = [{ value: "", label: allLabel ?? label }, ...options];
  const selection = items.find((option) => option.value === value)?.label ?? label;
  return (
    <Select
      items={items}
      value={value}
      disabled={disabled}
      onValueChange={(next) => {
        if (next !== null) onChange?.(next);
      }}
    >
      {inToolbar ? (
        <SelectTrigger
          aria-description={selection}
          className="@5xl/toolbar:hidden"
          render={<ListFilterButton count={value ? 1 : 0} />}
        />
      ) : (
        <SelectTrigger
          aria-label={label}
          title={selection}
          data-filtered={!!value || undefined}
          className="min-w-0"
        >
          <SelectValue className="grid">
            {items.map((item) => (
              <span
                key={item.value}
                aria-hidden={item.value !== value}
                className="col-start-1 row-start-1 truncate aria-hidden:invisible"
              >
                {item.label}
              </span>
            ))}
          </SelectValue>
        </SelectTrigger>
      )}
      <SelectContent>
        <SelectGroup>
          {items.map((item) => (
            <SelectItem
              key={item.value}
              value={item.value}
              disabled={choiceDisabled(counts, value, item.value)}
            >
              {item.value ? item.label : (allLabel ?? m.scope_all())}
              <FilterCount count={counts && (counts.get(item.value) ?? 0)} />
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}

export function ListChoiceToggle({
  label,
  allLabel,
  options,
  counts,
  value,
  onChange,
  disabled,
  inToolbar,
}: ChoiceProps & { inToolbar?: boolean }) {
  const allValue = useId();
  const choices = (
    <ToggleGroup
      aria-label={label}
      className={inToolbar ? "shrink-0 @max-5xl/toolbar:hidden" : undefined}
      value={[value || allValue]}
      disabled={disabled}
      onValueChange={([next]) => {
        if (next !== undefined) onChange?.(next === allValue ? "" : next);
      }}
    >
      <ToggleGroupItem value={allValue}>
        {allLabel ?? m.scope_all()}
        {!inToolbar && <FilterCount count={counts && (counts.get("") ?? 0)} />}
      </ToggleGroupItem>
      {options.map((option) => (
        <ToggleGroupItem
          key={option.value}
          value={option.value}
          disabled={choiceDisabled(counts, value, option.value)}
        >
          {option.label}
          <FilterCount count={counts && (counts.get(option.value) ?? 0)} />
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
  if (inToolbar) return choices;
  return (
    <ScrollStrip label={label} className="-mx-1">
      {choices}
    </ScrollStrip>
  );
}
