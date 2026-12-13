import { ToggleGroup, ToggleGroupItem } from "@/ui/components/toggle-group";
import type { FilterChip } from "./results-summary";
import { FilterCount } from "./filter-count";

export type ListChoice = { value: string; label: string };

export function choiceFilterChips(choice: {
  label: string | undefined;
  clear: () => void;
}): FilterChip[] {
  return choice.label ? [{ key: "choice", label: choice.label, remove: choice.clear }] : [];
}

export function choiceDisabled(
  counts: ReadonlyMap<string, number> | undefined,
  selected: string,
  value: string,
) {
  return !!value && selected !== value && !!counts && !counts.get(value);
}

export function ListChoiceFilter({
  label,
  allLabel,
  options,
  counts,
  value,
  onChange,
  disabled,
}: {
  label: string;
  allLabel: string;
  options: readonly ListChoice[];
  counts?: ReadonlyMap<string, number>;
  value: string;
  onChange?: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <ToggleGroup
      aria-label={label}
      className="max-w-full flex-wrap"
      value={[value]}
      disabled={disabled}
      onValueChange={([next]) => {
        if (next !== undefined) onChange?.(next);
      }}
    >
      <ToggleGroupItem value="">
        {allLabel}
        <FilterCount count={counts && (counts.get("") ?? 0)} />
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
}
