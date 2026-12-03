import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Skeleton } from "@/ui/components/skeleton";
import { DisplayBase } from "@/features/wiki-pages/list-page/display-base";
import { CardCaption, cardCaptionClass } from "@/features/wiki-pages/list-page/card-caption";
import { ResourceImage } from "@/features/resources/resource-image";
import type { NeighborDetail } from "./data";
import { useNeighborsOrigin } from "./navigation";

const stageClass = "relative isolate aspect-5/4";
const captionClass = `h-11 ${cardCaptionClass}`;

export function NeighborLink({
  neighbor,
  className,
  children,
}: {
  neighbor: NeighborDetail;
  className?: string;
  children?: ReactNode;
}) {
  const origin = useNeighborsOrigin();
  return (
    <Link
      to="/neighbors/$id"
      params={{ id: String(neighbor.id) }}
      state={{ neighborsOrigin: origin }}
      className={className}
      title={children ? undefined : neighbor.name}
    >
      {children ?? neighbor.name}
    </Link>
  );
}

export function galaxyNames(neighbor: NeighborDetail) {
  return neighbor.galaxies.join("、");
}

export function NeighborCard({ neighbor }: { neighbor: NeighborDetail }) {
  const { name, portrait } = neighbor;
  const galaxies = galaxyNames(neighbor);

  return (
    <NeighborLink
      neighbor={neighbor}
      className="block min-w-0 rounded-2xl text-center outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div aria-hidden="true" className={stageClass}>
        <DisplayBase />
        <ResourceImage
          image={portrait?.image ?? null}
          name=""
          variant="thumbnail"
          className="absolute inset-x-[5%] top-[-8%] aspect-auto h-[99%]"
        />
      </div>
      <div className={captionClass}>
        <CardCaption name={name} summary={galaxies} />
      </div>
    </NeighborLink>
  );
}

export function NeighborCardSkeleton() {
  return (
    <div aria-hidden="true">
      <div className={stageClass}>
        <DisplayBase />
      </div>
      <div className={`${captionClass} gap-1`}>
        <Skeleton className="h-5 w-3/5" />
        <Skeleton className="h-3 w-1/3" />
      </div>
    </div>
  );
}
