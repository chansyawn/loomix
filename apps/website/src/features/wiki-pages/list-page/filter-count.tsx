import { getLocale } from "@/paraglide/runtime.js";
export function formatCount(count: number) {
  return count.toLocaleString(getLocale());
}
export function FilterCount({ count }: { count: number | undefined }) {
  if (count === undefined) return null;
  return (
    <span
      data-slot="filter-count"
      className="ms-auto shrink-0 text-end text-xs font-normal text-muted-foreground tabular-nums"
    >
      {formatCount(count)}
    </span>
  );
}
