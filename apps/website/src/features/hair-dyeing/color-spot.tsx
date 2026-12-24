import { cn } from "@/ui/lib/utils";

export function ColorSpot({ color, className }: { color: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-block size-4 shrink-0 rounded-[48%_52%_53%_47%/53%_44%_56%_47%] border border-border",
        className,
      )}
      style={{ backgroundColor: color }}
    />
  );
}
