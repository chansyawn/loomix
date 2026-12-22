import type { ReactNode } from "react";
import { m } from "@/paraglide/messages.js";
import { cn } from "@/ui/lib/utils";

export function PageFrame({
  title,
  mode = "flow",
  loading = false,
  children,
}: {
  title: string;
  mode?: "flow" | "fill" | "wide";
  loading?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={loading ? m.list_loading_aria({ title }) : title}
      aria-busy={loading || undefined}
      data-wide-page={mode === "wide" ? "" : undefined}
      className={cn("@container/page min-w-0", mode === "fill" ? "flex h-full flex-col" : "pb-8")}
    >
      <div className={mode === "wide" ? "table-track" : "contents"}>
        <h1 className="sr-only shrink-0 font-heading text-3xl font-bold wrap-anywhere md:not-sr-only md:mb-4">
          <span className="journal-marker">{title}</span>
        </h1>
        {children}
      </div>
    </section>
  );
}
