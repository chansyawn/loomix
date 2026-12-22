import { FunnelXIcon, XIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { Badge } from "@/ui/components/badge";
import { Button } from "@/ui/components/button";
import { Skeleton } from "@/ui/components/skeleton";
import { revealHorizontalItem } from "@/ui/lib/reveal-horizontal-item";
import { formatCount } from "./filter-count";
import { TableScrollControls } from "./table-scroll";

export interface FilterChip {
  key: string;
  label: string;
  shortLabel?: string;
  remove: () => void;
}

export type FilterSummaryProps =
  | { total: number; chips: FilterChip[]; onClear: () => void }
  | { total: null; selectedCount: number };

function FilterChipButton({ chip }: { chip: FilterChip }) {
  return (
    <Badge
      render={<button type="button" />}
      className="max-w-none shrink-0 whitespace-nowrap"
      title={chip.label}
      aria-label={m.remove_filter({ label: chip.label })}
      onFocus={(event) => {
        if (event.currentTarget.matches(":focus-visible"))
          revealHorizontalItem(event.currentTarget);
      }}
      onClick={chip.remove}
    >
      {chip.shortLabel ?? chip.label}
      <XIcon data-icon="inline-end" aria-hidden="true" />
    </Badge>
  );
}

export function FilterSummary(summary: FilterSummaryProps) {
  const loading = summary.total === null;
  const selectedCount = loading ? summary.selectedCount : summary.chips.length;
  return (
    <div className="flex h-7 min-w-0 items-center gap-2">
      {loading ? (
        <Skeleton className="h-4 w-16 shrink-0" />
      ) : (
        <p
          role="status"
          className="shrink-0 text-xs whitespace-nowrap text-muted-foreground tabular-nums"
        >
          {m.list_total({ count: formatCount(summary.total) })}
        </p>
      )}
      {selectedCount > 0 && (
        <>
          <div
            role="region"
            aria-label={m.current_filters()}
            tabIndex={loading ? undefined : 0}
            className="relative -m-1 flex min-w-0 flex-1 scroll-px-4 scrollbar-none items-center gap-2 overflow-x-auto rounded-md p-1 focus-visible:control-focus supports-[animation-timeline:scroll()]:not-focus-within:scroll-fade-x"
          >
            {loading
              ? Array.from({ length: Math.min(selectedCount, 12) }, (_, index) => (
                  <Skeleton key={index} className="h-7 w-20 shrink-0" />
                ))
              : summary.chips.map((chip) => <FilterChipButton key={chip.key} chip={chip} />)}
          </div>
          <Button
            size="sm"
            title={m.clear_filters()}
            aria-label={m.clear_filters()}
            disabled={loading}
            onClick={loading ? undefined : summary.onClear}
          >
            <FunnelXIcon aria-hidden="true" className="@xs/toolbar:hidden" />
            <span className="@max-xs/toolbar:hidden">{m.clear()}</span>
          </Button>
        </>
      )}
      {!loading && <TableScrollControls />}
    </div>
  );
}
