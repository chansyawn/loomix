import { m } from "@/paraglide/messages.js";
import { Skeleton } from "@/ui/components/skeleton";
import { compactGrid } from "@/features/wiki-pages/list-page/grid-layout";
import {
  tableLinkClassName,
  textColumn,
  type ListColumn,
} from "@/features/wiki-pages/list-page/table-columns";
import { ResourceImage } from "@/features/resources/resource-image";
import { galaxyNames, NeighborCardSkeleton, NeighborLink } from "./neighbor-card";
import type { NeighborSummary } from "./view";

export const neighborsListPresentation = () => ({
  toolbar: {
    title: m.nav_neighbors(),
    searchLabel: m.neighbor_name_search(),
    placeholder: m.neighbor_name_hint(),
  },
  choice: { label: m.galaxy_filter(), allLabel: m.all_galaxies() },
  grid: compactGrid,
  card: <NeighborCardSkeleton />,
});

export const neighborColumns = (): ListColumn<NeighborSummary>[] => [
  {
    id: "name",
    header: m.nav_neighbors(),
    width: 192,
    cell: (neighbor) => (
      <div className="flex min-w-0 items-center gap-3">
        <ResourceImage
          image={neighbor.portrait?.image ?? null}
          alt=""
          variant="thumbnail"
          className="size-10 shrink-0 rounded-md"
        />
        <NeighborLink neighbor={neighbor} className={tableLinkClassName} />
      </div>
    ),
    skeleton: (
      <div className="flex items-center gap-3">
        <Skeleton className="size-10 shrink-0" />
        <Skeleton className="h-4 w-20" />
      </div>
    ),
  },
  textColumn("galaxies", m.galaxy(), 192, galaxyNames),
];
