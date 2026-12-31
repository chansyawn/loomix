import type { ReactNode } from "react";
import { ResourceImage } from "@/features/resources/resource-image";
import { m } from "@/paraglide/messages.js";
import { Skeleton } from "@/ui/components/skeleton";
import styles from "./home.module.css";

export function SummaryContent({
  image,
  name,
  children,
}: {
  image: string | null;
  name: string;
  children: ReactNode;
}) {
  return (
    <>
      <ResourceImage image={image} alt="" variant="sticker" className="w-(--entry-size) shrink-0" />
      <span className="max-w-full flex-1 type-name">{name}</span>
      <span className="max-w-full shrink-0 type-caption text-foreground tabular-nums">
        {children}
      </span>
    </>
  );
}

export function SummarySkeleton({ kind }: { kind: "crops" | "birthdays" }) {
  const crops = kind === "crops";
  const title = crops ? m.market_crops() : m.neighbor_birthdays();
  return (
    <div
      role="status"
      aria-label={m.list_loading_aria({ title })}
      className={crops ? `${styles.marketCrops} grid-cols-3` : styles.birthdays}
    >
      {Array.from({ length: crops ? 3 : 6 }, (_, index) => (
        <div key={index} aria-hidden className={styles.summaryEntry}>
          <Skeleton className="size-(--entry-size)" />
          <Skeleton className="my-1 h-3 w-1/2 max-w-12" />
          <Skeleton className="my-1 h-2.5 w-3/5 max-w-16" />
        </div>
      ))}
    </div>
  );
}
