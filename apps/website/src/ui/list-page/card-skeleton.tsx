import { Skeleton } from "@/ui/components/skeleton";

export function WideNameCellSkeleton() {
  return (
    <div className="flex min-w-0 items-center gap-2">
      <Skeleton className="aspect-2/1 w-12 shrink-0" />
      <Skeleton className="h-4 w-20" />
    </div>
  );
}
