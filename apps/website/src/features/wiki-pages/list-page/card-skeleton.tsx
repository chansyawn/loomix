import { Skeleton } from "@/ui/components/skeleton";

export function NameCellSkeleton({
  thumbnailSize,
  showRarity,
}: {
  thumbnailSize?: "wide";
  showRarity?: boolean;
}) {
  return (
    <div className="flex min-w-0 items-center gap-2.5 @max-lg:gap-1.5">
      <Skeleton className={thumbnailSize === "wide" ? "h-6 w-12 shrink-0" : "size-10 shrink-0"} />
      <div className="min-w-0 flex-1 space-y-1">
        <Skeleton className="h-4 w-4/5 max-w-28" />
        {showRarity && <Skeleton className="h-3 w-1/2 max-w-16" />}
      </div>
    </div>
  );
}
