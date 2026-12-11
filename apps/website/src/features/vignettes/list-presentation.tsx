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

export const vignetteListPresentation = {
  toolbar: { title: "小栖地", searchLabel: "搜索小栖地名称", placeholder: "搜索小栖地名称或拼音…" },
  choice: { label: "小栖地地形筛选", allLabel: "全部地形" },
  options: Object.entries(siteLabels).map(([value, label]) => ({ value, label })),
  ...vignetteCardPresentation,
};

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
    textColumn("size", "尺寸", 110, (entry) => entry.size),
    textColumn("stars", "星级", 80, (entry) => `${entry.stars} 星`),
    textColumn("terrain", "地形", 90, (entry) => entry.terrain),
  ];
}
