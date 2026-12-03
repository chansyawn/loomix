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
      header: "名称",
      width: 240,
      skeleton: <WideNameCellSkeleton />,
      cell: (entry) => (
        <div className="flex min-w-0 items-center gap-2">
          <ResourceImage
            image={entry.image}
            name=""
            variant="thumbnail"
            className="aspect-2/1 w-12 shrink-0 rounded-md"
          />
          <VignetteLink entry={entry} origin={origin} className={tableLinkClassName} />
        </div>
      ),
    },
    textColumn("terrain", "地形", 90, (entry) => entry.terrain),
    textColumn("size", "尺寸", 110, (entry) => entry.size),
    {
      id: "stars",
      header: "星级",
      width: 104,
      value: (entry) => entry.stars,
      cell: (entry) => (
        <span role="img" aria-label={`${entry.stars} 星`} title={`${entry.stars} 星`}>
          {"✦".repeat(entry.stars)}
        </span>
      ),
    },
  ];
}
