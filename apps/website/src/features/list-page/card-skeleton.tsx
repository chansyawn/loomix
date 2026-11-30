import { Card, CardHeader, CardMedia } from "@/ui/components/card";
import { Skeleton } from "@/ui/components/skeleton";

export function WideNameCellSkeleton() {
  return (
    <div className="flex min-w-0 items-center gap-2">
      <Skeleton className="aspect-2/1 w-12 shrink-0" />
      <Skeleton className="h-4 w-20" />
    </div>
  );
}

export function ListCardSkeleton({
  imageClassName = "aspect-square",
  tags = false,
}: {
  imageClassName?: string;
  tags?: boolean;
}) {
  return (
    <Card className="min-w-0" aria-hidden="true">
      <CardMedia>
        <Skeleton className={imageClassName} />
      </CardMedia>
      <CardHeader>
        <div className="flex h-lh items-center text-sm/snug">
          <Skeleton className="h-4 w-2/3" />
        </div>
        {tags ? <Skeleton className="h-4 w-1/2" /> : null}
      </CardHeader>
    </Card>
  );
}
