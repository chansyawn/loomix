import { Await } from "@tanstack/react-router";
import type { ReactNode, RefObject } from "react";
import { Skeleton } from "@/ui/components/skeleton";
import { cn } from "@/ui/lib/utils";
import { DetailChapter } from "./detail-headings";

export type ImageAspect = "aspect-square" | "aspect-video" | "aspect-2/1";
export const overviewLayout = "@container/detail-fields flex min-w-0 flex-col gap-4";
export const titleLayout =
  "grid min-h-(--portrait) content-center gap-1.5 ps-[calc(var(--portrait,0px)*1.15)]";
export const navigationLayout =
  "sticky top-4 hidden max-h-[calc(var(--detail-scrollport-height,100svh)-2rem)] min-w-0 shrink-0 flex-col gap-2 overflow-y-auto rounded-2xl bg-card p-2.5 @min-[48rem]/detail-page:flex";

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
      <div
        className={cn(
          "relative grid items-start gap-4 pb-10 @min-[48rem]/detail-page:grid-cols-[clamp(14rem,25%,18rem)_minmax(0,1fr)] @min-[48rem]/detail-page:gap-10 @min-[48rem]/detail-page:pt-6",
          imageAspect === "aspect-square" &&
            "@max-[48rem]/detail-page:[--portrait:clamp(5rem,24cqi,7rem)]",
        )}
      >
        <div className="contents @min-[48rem]/detail-page:flex @min-[48rem]/detail-page:flex-col @min-[48rem]/detail-page:self-stretch">
          <div
            className={cn(
              "mx-auto grid w-full max-w-72 items-center overflow-hidden rounded-3xl bg-muted/30 *:w-full @min-[48rem]/detail-page:mb-4",
              imageAspect,
              imageAspect === "aspect-square" &&
                "@max-[48rem]/detail-page:absolute @max-[48rem]/detail-page:inset-s-0 @max-[48rem]/detail-page:top-0 @max-[48rem]/detail-page:w-(--portrait)",
            )}
          >
            {image}
          </div>
          {navigation}
        </div>
        <div
          ref={contentRef}
          className="@container/detail-content flex min-w-0 flex-col gap-7 sm:gap-8 **:[[id]]:scroll-mt-(--detail-anchor-offset,0px)"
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
      image={<Skeleton className="size-full" />}
      navigation={
        sectionTitle && (
          <div className={navigationLayout}>
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
          </div>
        )
      }
    >
      <div
        aria-hidden="true"
        className={cn(
          overviewLayout,
          imageAspect === null && "hidden @min-[48rem]/detail-page:flex",
        )}
      >
        <div className={titleLayout}>
          <Skeleton className="h-9 w-2/3 sm:h-10" />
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
        <DetailChapter
          id="pending-chapter"
          title={sectionTitle}
          content={
            <div aria-hidden="true" className="grid gap-2 rounded-lg border p-3">
              {[0, 1, 2].map((index) => (
                <Skeleton key={index} className="h-8 w-full" />
              ))}
            </div>
          }
        />
      )}
    </DetailFrame>
  );
}
