import { m } from "@/paraglide/messages.js";
import { Skeleton } from "@/ui/components/skeleton";
import { portraitCardPresentation } from "@/features/wiki-pages/list-page/portrait-card";
import { textColumn, type ListColumn } from "@/features/wiki-pages/list-page/table-columns";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import { galaxyNames } from "./neighbor-card";
import type { NeighborSummary } from "./view";

export const neighborsListPresentation = () => ({
  toolbar: {
    title: m.nav_neighbors(),
    searchLabel: m.neighbor_name_search(),
  },
  choice: { label: m.galaxy_filter(), allLabel: m.all_galaxies() },
  ...portraitCardPresentation,
});

export const neighborColumns = (): ListColumn<NeighborSummary>[] => [
  {
    id: "name",
    header: m.nav_neighbors(),
    width: 192,
    cell: (neighbor) => (
      <GameplayRelationItem
        variant="table"
        name={neighbor.name}
        media={neighbor.portrait?.image ?? null}
        destination={{ to: "/neighbors/$id", params: { id: String(neighbor.id) } }}
      />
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
