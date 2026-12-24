import { Await } from "@tanstack/react-router";
import type { ReactNode, RefObject } from "react";
import { Skeleton } from "@/ui/components/skeleton";
import { cn } from "@/ui/lib/utils";
import { DetailChapter } from "./chapter";
import styles from "./layout.module.css";

export type ImageAspect = "aspect-square" | "aspect-video" | "aspect-2/1";

export function DetailFrame({
  image,
  imageAspect = "aspect-square",
  navigation,
  children,
  contentRef,
  loadingLabel,
}: {
  image: ReactNode;
  imageAspect?: ImageAspect;
  navigation: ReactNode;
  children: ReactNode;
  contentRef?: RefObject<HTMLDivElement | null>;
  loadingLabel?: string;
}) {
  return (
    <article
      aria-label={loadingLabel}
      aria-busy={loadingLabel ? true : undefined}
      className="@container/detail-page"
    >
      <div className={cn(styles.frame, imageAspect === "aspect-square" && styles.square)}>
        <div className={styles.rail}>
          <div
            className={cn(
              "relative isolate mx-auto grid w-full max-w-80 shrink-0 place-items-center",
              imageAspect,
              styles.artwork,
            )}
          >
            {image}
          </div>
          {navigation}
        </div>
        <div
          ref={contentRef}
          className={cn("@container/detail-content flex min-w-0 flex-col gap-6", styles.content)}
        >
          {children}
        </div>
      </div>
    </article>
  );
}

export function PendingDetail({
  label,
  imageAspect,
}: {
  label: string;
  imageAspect?: Promise<ImageAspect | null>;
}) {
  const fallback = <DetailPageLoading label={label} imageAspect={null} />;
  if (!imageAspect) return fallback;
  return (
    <Await promise={imageAspect} fallback={fallback}>
      {(aspect) => <DetailPageLoading label={label} imageAspect={aspect} />}
    </Await>
  );
}

export function DetailPageLoading({
  label,
  imageAspect,
  sectionTitle,
}: {
  label: string;
  imageAspect: ImageAspect | null;
  sectionTitle?: string;
}) {
  return (
    <DetailFrame
      loadingLabel={label}
      imageAspect={imageAspect ?? "aspect-2/1"}
      image={
        <div
          className={
            imageAspect === "aspect-square" ? "artwork-swatch" : "absolute inset-0 photo-mask"
          }
        >
          <Skeleton className="size-full" />
        </div>
      }
      navigation={null}
    >
      <div
        aria-hidden="true"
        className={cn(styles.overview, imageAspect === null && styles.pendingOverview)}
      >
        <div className={styles.title}>
          <Skeleton className="h-7.5 w-2/3 @min-[30rem]/detail-fields:h-9.5" />
          <Skeleton className="h-5 w-2/5" />
        </div>
        <div className="grid gap-1">
          <div className="grid gap-x-5 gap-y-2 @min-[30rem]/detail-fields:grid-cols-2">
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index} className="flex min-h-8 items-center gap-2.5">
                <Skeleton className="h-4 w-12" />
                <Skeleton className="h-5 w-1/2" />
              </div>
            ))}
          </div>
        </div>
      </div>
      <span role="status" className="sr-only">
        {label}
      </span>
      {sectionTitle && (
        <DetailChapter id="pending-chapter" title={sectionTitle}>
          <div aria-hidden="true" className="grid gap-3">
            {[0, 1, 2].map((index) => (
              <Skeleton key={index} className="h-8 w-full" />
            ))}
          </div>
        </DetailChapter>
      )}
    </DetailFrame>
  );
}
