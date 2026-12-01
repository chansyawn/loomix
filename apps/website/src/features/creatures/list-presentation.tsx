import { BugIcon, LayersIcon } from "lucide-react";
import { ListCardSkeleton } from "../list-page/card-skeleton";
import { wideGrid } from "../list-page/grid-layout";
import type { ListTab } from "../list-page/page";
import { itemDisplayPresentation } from "../omnidex/item-display-card";
import type { View } from "./search";

export const title = "生物";
export const tabs: ListTab<"items" | "series">[] = [
  { value: "items", label: "生物", icon: <BugIcon /> },
  { value: "series", label: "生物系列", icon: <LayersIcon /> },
];
export function listPresentation(view: View) {
  const entry = {
    items: { unit: "种生物", searchLabel: "搜索生物名称", placeholder: "搜索生物名称或拼音…" },
    series: { unit: "个系列", searchLabel: "搜索系列名称", placeholder: "搜索系列名称或拼音…" },
  }[view];
  return {
    ...entry,
    ...(view === "items"
      ? itemDisplayPresentation()
      : { grid: wideGrid(124), card: <ListCardSkeleton imageClassName="aspect-2/1" tags /> }),
  };
}
