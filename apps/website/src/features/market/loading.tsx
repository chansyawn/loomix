import { m } from "@/paraglide/messages.js";
import { Skeleton } from "@/ui/components/skeleton";
import { MarketClockSkeleton } from "./heading";
import { CropTableSkeleton } from "./offer-table";
import crops from "./crops.module.css";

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
            <div className={crops.range}>
              {m.market_range()} <Skeleton className="inline-block h-2.5 w-8" />
            </div>
          </div>
        ))}
      </div>
      <div data-list-toolbar="" className={crops.toolbar} aria-hidden>
        <Skeleton className="my-1.5 h-4 w-28 max-w-full" />
        <div className={crops.filters}>
          <MarketClockSkeleton />
          <Skeleton className="my-2.5 h-4 w-28 max-w-full" />
        </div>
        <Skeleton className="h-4 w-16" />
        <Skeleton className="size-7" />
      </div>
      <CropTableSkeleton />
    </div>
  );
}
