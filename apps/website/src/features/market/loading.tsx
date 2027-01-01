import { m } from "@/paraglide/messages.js";
import { Skeleton } from "@/ui/components/skeleton";
import { CropTableSkeleton } from "./offer-table";
import crops from "./crops.module.css";

export function CropToolbarPlaceholder() {
  return (
    <div className={crops.toolbar} aria-hidden>
      <Skeleton className="h-3 max-w-32" />
      <Skeleton className="my-2.5 h-4 w-32 max-w-full" />
      <Skeleton className="h-8 w-24 max-w-full justify-self-end @lg/page:w-40" />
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
            <div className={crops.range}>
              {m.market_range()} <Skeleton className="inline-block h-2.5 w-8" />
            </div>
          </div>
        ))}
      </div>
      <div aria-hidden className="flex h-7 items-center justify-between gap-3">
        <Skeleton className="h-4 w-1/2 max-w-52" />
        <Skeleton className="h-4 w-20" />
      </div>
      <CropTableSkeleton />
    </div>
  );
}
