import { Link } from "@tanstack/react-router";
import { m } from "@/paraglide/messages.js";
import type { ReactNode } from "react";
import { Skeleton } from "@/ui/components/skeleton";
import { DisplayBase } from "@/features/wiki-pages/list-page/display-base";
import { ResourceImage } from "@/features/resources/resource-image";
import type { NeighborSummary } from "./view";
import { useNeighborsOrigin } from "./navigation";

const stageClass = "relative isolate aspect-5/4";
const captionClass = "flex h-18 min-w-0 flex-col items-center px-2 pt-1";

export function NeighborLink({
  neighbor,
  className,
  children,
}: {
  neighbor: NeighborSummary;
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
    >
      {children ?? neighbor.name}
    </Link>
  );
}

export function galaxyNames(neighbor: NeighborSummary) {
  return neighbor.galaxies.join(m.list_separator());
}

export function NeighborCard({ neighbor }: { neighbor: NeighborSummary }) {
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
          alt=""
          variant="thumbnail"
          className="absolute inset-x-[5%] top-[-8%] aspect-auto h-[99%]"
        />
      </div>
      <div className={captionClass}>
        <h2
          className="line-clamp-2 max-w-full font-heading text-base/6 font-semibold wrap-anywhere"
          title={name}
        >
          {name}
        </h2>
        {galaxies ? (
          <p className="max-w-full truncate text-xs/4 text-muted-foreground" title={galaxies}>
            {galaxies}
          </p>
        ) : null}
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
