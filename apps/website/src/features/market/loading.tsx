import { m } from "@/paraglide/messages.js";
import { Skeleton } from "@/ui/components/skeleton";
import { CropTableSkeleton } from "./offer-layout";
import crops from "./crops.module.css";

export function MarketClockSkeleton() {
  return (
    <div className="inline-flex size-6 shrink-0 items-center justify-center" aria-hidden>
      <Skeleton className="size-3.5" />
    </div>
  );
}

export function CropPlaceholder() {
  return (
    <div className="contents" role="status">
      <span className="sr-only">{m.loading()}</span>
      <div data-list-toolbar="" className={crops.cards} aria-hidden>
        {[0, 1, 2].map((i) => (
          <div key={i} className={crops.card}>
            <Skeleton className={crops.image} />
            <Skeleton className="my-1 h-3 w-8 max-w-full" />
            <div className={crops.best}>
              <Skeleton className="h-4 w-16 max-w-full" />
            </div>
          </div>
        ))}
      </div>
      <div data-list-toolbar="" className={crops.toolbar} aria-hidden>
        <div className={crops.heading}>
          <Skeleton className="my-1.5 h-4 w-10" />
          <Skeleton className="my-1.5 h-3 w-36 max-w-full" />
          <div className="ms-auto">
            <MarketClockSkeleton />
          </div>
        </div>
        <div className={crops.filters}>
          <Skeleton className="my-2.5 h-4 w-28 max-w-full" />
        </div>
        <Skeleton className="h-4 w-16" />
      </div>
      <CropTableSkeleton />
    </div>
  );
}
