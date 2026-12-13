import { m } from "@/paraglide/messages.js";
import { WideNameCellSkeleton } from "@/features/wiki-pages/list-page/card-skeleton";
import { textColumn, type ListColumn } from "@/features/wiki-pages/list-page/table-columns";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import { vignetteCardPresentation } from "./vignette-card";
import { siteLabels, type VignetteSummary } from "./view";

export const vignetteListPresentation = () => ({
  toolbar: {
    title: m.nav_vignettes(),
    searchLabel: m.vignette_name_search(),
    placeholder: m.vignette_name_hint(),
  },
  choice: { label: m.vignette_terrain_filter(), allLabel: m.all_terrain() },
  options: Object.entries(siteLabels).map(([value, label]) => ({ value, label })),
  ...vignetteCardPresentation,
});

export function vignetteColumns(): ListColumn<VignetteSummary>[] {
  return [
    {
      id: "name",
      header: m.name(),
      width: 240,
      skeleton: <WideNameCellSkeleton />,
      cell: (entry) => (
        <GameplayRelationItem
          variant="table"
          name={entry.name}
          media={entry.image}
          thumbnailSize="wide"
          destination={{ to: "/vignettes/$id", params: { id: String(entry.id) } }}
        />
      ),
    },
    textColumn("size", m.size(), 110, (entry) => entry.size),
    textColumn("stars", m.star_rank(), 80, (entry) => m.readable_stars({ stars: entry.stars })),
    textColumn("terrain", m.terrain(), 90, (entry) => entry.terrain),
  ];
}
