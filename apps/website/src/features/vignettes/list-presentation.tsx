import { m } from "@/paraglide/messages.js";
import { WideNameCellSkeleton } from "@/features/wiki-pages/list-page/card-skeleton";
import {
  textColumn,
  tableLinkClassName,
  type ListColumn,
} from "@/features/wiki-pages/list-page/table-columns";
import { ResourceImage } from "@/features/resources/resource-image";
import { VignetteLink, type VignetteOrigin } from "./navigation";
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

export function vignetteColumns(origin?: VignetteOrigin): ListColumn<VignetteSummary>[] {
  return [
    {
      id: "name",
      header: m.name(),
      width: 240,
      skeleton: <WideNameCellSkeleton />,
      cell: (entry) => (
        <div className="flex min-w-0 items-center gap-2">
          <ResourceImage
            image={entry.image}
            alt=""
            variant="thumbnail"
            className="aspect-2/1 w-12 shrink-0 rounded-md"
          />
          <VignetteLink entry={entry} origin={origin} className={tableLinkClassName} />
        </div>
      ),
    },
    textColumn("size", m.size(), 110, (entry) => entry.size),
    textColumn("stars", m.star_rank(), 80, (entry) => m.readable_stars({ stars: entry.stars })),
    textColumn("terrain", m.terrain(), 90, (entry) => entry.terrain),
  ];
}
