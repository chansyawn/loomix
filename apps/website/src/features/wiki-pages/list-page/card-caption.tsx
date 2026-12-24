import type { ReactNode } from "react";
import { Skeleton } from "@/ui/components/skeleton";

export type CardSubtitle = string | readonly [ReactNode, ReactNode] | null;

export function CardCaption({
  name,
  subtitle,
  as: Title = "h2",
}: {
  name: ReactNode;
  subtitle?: CardSubtitle;
  as?: "h2" | "span";
}) {
  const [primary, secondary] =
    typeof subtitle === "string" ? [subtitle] : (subtitle?.filter(Boolean) ?? []);
  return (
    <>
      <Title className="mt-1.5 max-w-full min-w-0 px-1 type-title text-balance wrap-anywhere hyphens-auto link-label [hyphenate-limit-chars:12_4_4]">
        {name}
      </Title>
      {primary && (
        <span className="mx-1 flex min-w-0 flex-wrap items-center justify-center gap-x-3 overflow-x-clip pt-0.5 type-caption text-balance wrap-anywhere text-muted-foreground tabular-nums">
          <span className="min-w-0 grow">{primary}</span>
          {secondary && (
            <span className="relative min-w-0 grow">
              <span aria-hidden="true" className="absolute -inset-s-3 w-3">
                ·
              </span>
              {secondary}
            </span>
          )}
        </span>
      )}
    </>
  );
}

export function CardCaptionSkeleton() {
  return (
    <>
      <Skeleton className="mt-2 h-5 w-3/5" />
      <Skeleton className="mt-1 h-4 w-1/3" />
    </>
  );
}
