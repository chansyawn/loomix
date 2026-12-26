import type { ReactNode } from "react";
import { m } from "@/paraglide/messages.js";
import { cn } from "@/ui/lib/utils";
import tableStyles from "./list-page/table.module.css";

export function PageFrame({
  title,
  heading,
  action,
  mode = "flow",
  loading = false,
  children,
}: {
  title: string;
  heading?: ReactNode;
  action?: ReactNode;
  mode?: "flow" | "fill" | "wide";
  loading?: boolean;
  children: ReactNode;
}) {
  const pageHeading = heading ?? (
    <h1
      className={cn(
        "shrink-0 type-page wrap-anywhere",
        action ? "max-w-full" : "sr-only md:not-sr-only md:mb-4",
      )}
    >
      <span className="journal-marker">{title}</span>
    </h1>
  );
  return (
    <section
      aria-label={loading ? m.list_loading_aria({ title }) : title}
      aria-busy={loading || undefined}
      className={cn("@container/page min-w-0", mode === "fill" ? "flex h-full flex-col" : "pb-8")}
    >
      <div className={mode === "wide" ? tableStyles.track : "contents"}>
        {action ? (
          <div className="mb-3 flex shrink-0 flex-wrap items-center justify-between gap-2 md:mb-4">
            {pageHeading}
            {action}
          </div>
        ) : (
          pageHeading
        )}
        {children}
      </div>
    </section>
  );
}
