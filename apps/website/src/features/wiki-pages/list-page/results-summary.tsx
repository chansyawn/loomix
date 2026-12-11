import { localizedLabel } from "@/features/localization/display-label";
import { getLocale } from "@/paraglide/runtime.js";
import { m } from "@/paraglide/messages.js";
import { XIcon } from "lucide-react";
import { Badge } from "@/ui/components/badge";
import { FilterSummary } from "./filter-summary";
export interface FilterChip {
  key: string;
  label: string;
  remove: () => void;
}

export function ListResultsSummary({
  total,
  unit,
  chips,
  onClear,
}: {
  total: number;
  unit: string;
  chips: FilterChip[];
  onClear?: () => void;
}) {
  return (
    <FilterSummary
      status={
        <p role="status" className="text-xs whitespace-nowrap text-muted-foreground">
          {m.list_total({
            count: new Intl.NumberFormat(getLocale()).format(total),
            unit: localizedLabel(unit),
          })}
        </p>
      }
      chips={chips.map((chip) => (
        <Badge
          key={chip.key}
          variant="secondary"
          className="min-h-6 max-w-full shrink-0"
          render={
            <button
              type="button"
              aria-label={m.remove_filter({ label: chip.label })}
              onClick={chip.remove}
            />
          }
        >
          <span className="truncate">{chip.label}</span>
          <XIcon data-icon="inline-end" aria-hidden="true" />
        </Badge>
      ))}
      onClear={onClear}
    />
  );
}
