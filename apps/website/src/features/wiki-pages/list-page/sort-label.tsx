import { ArrowDownIcon, ArrowUpIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/ui/lib/utils";

export const sortTriggerClass =
  "group/sort inline-flex min-h-8 min-w-0 max-w-full cursor-pointer items-center rounded-sm text-inherit hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring";

export function SortLabel({
  direction,
  numeric,
  reserveIcon,
  children,
}: {
  direction?: "asc" | "desc";
  numeric?: boolean;
  reserveIcon?: boolean;
  children: ReactNode;
}) {
  const Icon = direction === "asc" ? ArrowUpIcon : ArrowDownIcon;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-left wrap-anywhere whitespace-normal",
        numeric && "flex-row-reverse text-right",
      )}
    >
      <span
        className={cn(
          "group-hover/sort:journal-marker",
          direction && "journal-marker text-foreground",
        )}
      >
        {children}
      </span>
      {(direction || reserveIcon) && (
        <Icon
          aria-hidden="true"
          className={cn("size-3.5 shrink-0 text-foreground", !direction && "invisible")}
        />
      )}
    </span>
  );
}
