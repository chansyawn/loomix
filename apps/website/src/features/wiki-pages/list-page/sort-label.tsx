import { ArrowDownIcon, ArrowDownUpIcon, ArrowUpIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/ui/lib/utils";

export const sortTriggerClass =
  "inline-flex min-h-8 max-w-full cursor-pointer items-center rounded-sm text-inherit hover:text-primary focus-visible:outline-2 focus-visible:outline-ring";

export function SortLabel({
  direction,
  numeric,
  children,
}: {
  direction?: "asc" | "desc";
  numeric?: boolean;
  children: ReactNode;
}) {
  const Icon =
    direction === "asc" ? ArrowUpIcon : direction === "desc" ? ArrowDownIcon : ArrowDownUpIcon;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-left wrap-anywhere whitespace-normal",
        numeric && "flex-row-reverse text-right",
      )}
    >
      {children}
      <Icon aria-hidden="true" className="size-3.5 shrink-0" />
    </span>
  );
}
