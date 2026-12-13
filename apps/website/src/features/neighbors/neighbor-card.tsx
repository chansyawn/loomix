import { cardLink, cardTitle, cardLift } from "@/features/wiki-pages/list-page/card-styles";
import { EntryLink } from "@/features/entry-relations/links";
import { m } from "@/paraglide/messages.js";
import { Skeleton } from "@/ui/components/skeleton";
import { DisplayBase } from "@/features/wiki-pages/list-page/display-base";
import { ResourceImage } from "@/features/resources/resource-image";
import type { NeighborSummary } from "./view";

const stageClass = "relative isolate aspect-5/4";
const captionClass = "flex h-18 min-w-0 flex-col items-center px-2 pt-1";

export function galaxyNames(neighbor: NeighborSummary) {
  return neighbor.galaxies.join(m.list_separator());
}

export function NeighborCard({ neighbor }: { neighbor: NeighborSummary }) {
  const { name, portrait } = neighbor;
  const galaxies = galaxyNames(neighbor);

  return (
    <EntryLink
      to="/neighbors/$id"
      params={{ id: String(neighbor.id) }}
      className={`block min-w-0 rounded-2xl text-center ${cardLink}`}
    >
      <div aria-hidden="true" className={stageClass}>
        <DisplayBase />
        <ResourceImage
          image={portrait?.image ?? null}
          alt=""
          variant="thumbnail"
          className={`absolute inset-x-[5%] top-[-8%] aspect-auto h-[99%] ${cardLift}`}
        />
      </div>
      <div className={captionClass}>
        <h2
          className={`line-clamp-2 max-w-full font-heading text-base/6 font-semibold wrap-anywhere ${cardTitle}`}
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
    </EntryLink>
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
