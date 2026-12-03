import { itemDisplayPresentation } from "../item-display-card";
import { PackageIcon, SparklesIcon } from "lucide-react";
import type { ListTab } from "@/features/wiki-pages/list-page/page";
import type { MiscellaneousSearch } from "./search";

export const title = "杂物";
type Tab = MiscellaneousSearch["tab"];

export function miscellaneousTabs(counts?: Record<Tab, number>): ListTab<Tab>[] {
  return [
    { value: "items", label: "材料", icon: <PackageIcon />, count: counts?.items },
    { value: "utilities", label: "道具", icon: <SparklesIcon />, count: counts?.utilities },
  ];
}

export function listPresentation(tab: Tab) {
  const label = tab === "utilities" ? "道具" : title;
  const entry = {
    label,
    unit: `件${label}`,
    searchLabel: `搜索${label}名称`,
    placeholder: `搜索${label}名称或拼音…`,
  };
  return {
    ...entry,
    ...itemDisplayPresentation({ showSubtitle: false }),
  };
}
