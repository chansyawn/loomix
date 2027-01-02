import type { ReactNode } from "react";
import { FunnelXIcon, XIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { cn } from "@/ui/lib/utils";
import { Badge } from "@/ui/components/badge";
import { Button } from "@/ui/components/button";
import { OverflowText, OverflowTooltip } from "@/ui/components/overflow-text";
import { ScrollStrip } from "@/ui/components/scroll-strip";
import { Skeleton } from "@/ui/components/skeleton";
import { formatCount } from "./filter-count";

export interface FilterChip {
  key: string;
  label: string;
  shortLabel?: string;
  remove: () => void;
}

export type FilterSummaryProps =
  | {
      total: number;
      note?: string;
      trailing?: ReactNode;
      formatTotal?: (input: { count: string }) => string;
      chips: FilterChip[];
      onClear: () => void;
    }
  | { total: null; selectedCount: number };

function FilterChipButton({ chip }: { chip: FilterChip }) {
  return (
    <OverflowTooltip>
      <Badge
        render={<button type="button" />}
        className="scroll-strip-item shrink-0 whitespace-nowrap"
        aria-label={m.remove_filter({ label: chip.label })}
        onClick={({ currentTarget }) => {
          if (currentTarget.matches(":focus-visible")) {
            const next = currentTarget.nextElementSibling ?? currentTarget.previousElementSibling;
            if (next instanceof HTMLElement) next.focus({ preventScroll: true });
            else focusTotal(currentTarget);
          }
          chip.remove();
        }}
      >
        <span className="min-w-0" dir={chip.shortLabel ? "auto" : "rtl"}>
          <OverflowText lines={1} fullText={chip.label}>
            <bdi>{chip.shortLabel ?? chip.label}</bdi>
          </OverflowText>
        </span>
        <XIcon data-icon="inline-end" aria-hidden="true" />
      </Badge>
    </OverflowTooltip>
  );
}

function focusTotal(element: HTMLElement) {
  element.closest("[data-list-toolbar]")?.querySelector<HTMLElement>('[role="status"]')?.focus({
    preventScroll: true,
  });
}

export function FilterSummary(summary: FilterSummaryProps) {
  const loading = summary.total === null;
  const selectedCount = loading ? summary.selectedCount : summary.chips.length;
  const trailing = !loading && summary.trailing;
  const note = !loading && summary.note;
  return (
    <div
      className={cn(
        "my-2 flex min-h-7 min-w-0 items-center gap-x-2 gap-y-1",
        (note || trailing) && "flex-wrap",
      )}
    >
      {loading ? (
        <Skeleton className="h-4 w-16 shrink-0" />
      ) : (
        <p
          role="status"
          tabIndex={-1}
          className="shrink-0 rounded-sm type-caption whitespace-nowrap text-muted-foreground tabular-nums focus-visible:control-focus"
        >
          {(summary.formatTotal ?? m.list_total)({ count: formatCount(summary.total) })}
        </p>
      )}
      {selectedCount > 0 && (
        <>
          {loading ? (
            <div className="flex min-w-0 flex-1 gap-2 overflow-clip">
              {Array.from({ length: Math.min(selectedCount, 12) }, (_, index) => (
                <Skeleton key={index} className="h-7 w-20 shrink-0" />
              ))}
            </div>
          ) : (
            <ScrollStrip
              label={m.current_filters()}
              tabIndex={0}
              className="@container -m-1 flex-1 basis-28"
            >
              <div className="items-center gap-2">
                {summary.chips.map((chip) => (
                  <FilterChipButton key={chip.key} chip={chip} />
                ))}
              </div>
            </ScrollStrip>
          )}
          <Button
            size="sm"
            title={m.clear_filters()}
            aria-label={m.clear_filters()}
            disabled={loading}
            onClick={({ currentTarget }) => {
              if (loading) return;
              if (currentTarget.matches(":focus-visible")) focusTotal(currentTarget);
              summary.onClear();
            }}
          >
            <FunnelXIcon aria-hidden="true" className="@sm/toolbar:hidden" />
            <span className="@max-sm/toolbar:hidden">{m.clear()}</span>
          </Button>
        </>
      )}
      {trailing && <div className="ms-auto min-w-0">{trailing}</div>}
      {note && (
        <span role="status" className="type-caption wrap-anywhere text-muted-foreground">
          {note}
        </span>
      )}
    </div>
  );
}
