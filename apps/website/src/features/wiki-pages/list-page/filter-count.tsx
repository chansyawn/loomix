import { getLocale } from "@/paraglide/runtime.js";
export function formatCount(count: number) {
  return count.toLocaleString(getLocale());
}
export function FilterCount({ count }: { count: number | undefined }) {
  if (count === undefined) return null;
  return (
    <span className="ms-auto shrink-0 text-xs font-normal text-muted-foreground tabular-nums">
      {formatCount(count)}
    </span>
  );
}
