import type { ComponentProps } from "react";
import { SlidersHorizontalIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { Button } from "@/ui/components/button";
import { formatCount } from "./filter-count";

export function ListFilterButton({
  count,
  label = m.filter(),
  ...props
}: ComponentProps<typeof Button> & { count: number; label?: string }) {
  return (
    <Button {...props} title={label} data-filtered={count > 0 || undefined}>
      <SlidersHorizontalIcon
        aria-hidden="true"
        className="@2xl/toolbar:group-data-filtered/button:hidden"
      />
      <span className="@max-2xl/toolbar:sr-only">{label}</span>
      {count > 0 && (
        <span className="min-w-4 type-caption tabular-nums @max-2xl/toolbar:sr-only">
          <span className="sr-only">{m.selected()} </span>
          {formatCount(count)}
        </span>
      )}
    </Button>
  );
}
