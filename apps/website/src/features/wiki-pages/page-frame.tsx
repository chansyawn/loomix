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
  mode?: "flow" | "fill";
  loading?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={loading ? m.list_loading_aria({ title }) : title}
      aria-busy={loading || undefined}
      className={cn("@container/page min-w-0", mode === "fill" ? "flex h-full flex-col" : "pb-8")}
    >
      <h1 className="sr-only shrink-0 text-3xl font-semibold tracking-tight md:not-sr-only md:mb-4">
        {title}
      </h1>
      {children}
    </section>
  );
}
