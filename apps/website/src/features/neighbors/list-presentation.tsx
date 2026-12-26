import { SeasonMarked } from "@/features/seasons/marks";
import { m } from "@/paraglide/messages.js";
import { NameCellSkeleton } from "@/features/wiki-pages/list-page/card-skeleton";
import { portraitCardPresentation } from "@/features/wiki-pages/list-page/portrait-card";
import {
  textColumn,
  textListColumn,
  type ListColumn,
} from "@/features/wiki-pages/list-page/table-columns";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import type { NeighborSummary } from "./view";

export const neighborsListPresentation = () => ({
  toolbar: {
    title: m.nav_neighbors(),
    searchLabel: m.neighbor_name_search(),
  },
  choice: { label: m.galaxy_filter(), allLabel: m.all_galaxies() },
  ...portraitCardPresentation,
});

export function neighborColumns(
  birthdays: Partial<Record<number, string>> = {},
): ListColumn<NeighborSummary>[] {
  return [
    {
      id: "name",
      header: m.nav_neighbors(),
      width: "name",
      cell: (neighbor) => (
        <SeasonMarked layout="table" themeSeasons={neighbor.themeSeasons}>
          <GameplayRelationItem
            layout="primary"
            name={neighbor.name}
            media={neighbor.portrait?.image ?? null}
            destination={{ to: "/neighbors/$id", params: { id: String(neighbor.id) } }}
          />
        </SeasonMarked>
      ),
      skeleton: <NameCellSkeleton />,
    },
    textListColumn("galaxies", m.galaxy(), "short", (neighbor) => neighbor.galaxies),
    textColumn("birthday", m.birthday(), "short", (neighbor) => birthdays[neighbor.id]),
  ];
}
