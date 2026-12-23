import { m } from "@/paraglide/messages.js";
import { NameCellSkeleton } from "@/features/wiki-pages/list-page/card-skeleton";
import {
  numericColumn,
  textColumn,
  type ListColumn,
} from "@/features/wiki-pages/list-page/table-columns";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import { wideCardPresentation } from "@/features/wiki-pages/list-page/wide-card";
import { siteLabels, type VignetteSummary } from "./view";

export const vignetteListPresentation = () => ({
  toolbar: {
    title: m.nav_vignettes(),
    searchLabel: m.vignette_name_search(),
  },
  choice: { label: m.vignette_terrain_filter(), allLabel: m.all_terrain() },
  options: Object.entries(siteLabels).map(([value, label]) => ({ value, label })),
  ...wideCardPresentation,
});

export function vignetteColumns(): ListColumn<VignetteSummary>[] {
  return [
    {
      id: "name",
      header: m.name(),
      width: "name",
      skeleton: <NameCellSkeleton thumbnailSize="wide" />,
      cell: (entry) => (
        <GameplayRelationItem
          layout="primary"
          name={entry.name}
          media={entry.image}
          thumbnailSize="wide"
          destination={{ to: "/vignettes/$id", params: { id: String(entry.id) } }}
        />
      ),
    },
    numericColumn("stars", m.star_rank(), "short", (entry) => entry.stars),
    textColumn("size", m.size(), "attribute", (entry) => entry.size),
    textColumn("terrain", m.terrain(), "attribute", (entry) => entry.terrain),
  ];
}
