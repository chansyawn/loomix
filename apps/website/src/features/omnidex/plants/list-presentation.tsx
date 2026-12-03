import { BeanIcon, Flower2Icon, LayersIcon, SproutIcon } from "lucide-react";
import type { ListTab } from "@/features/wiki-pages/list-page/page";
import { collectionDisplayPresentation } from "../collection-display-card";
import { itemDisplayPresentation } from "../item-display-card";
import type { View } from "./search";

export const title = "植物";
export const tabs: ListTab<View>[] = [
  { value: "items", label: "植物单品", icon: <SproutIcon /> },
  { value: "series", label: "植物系列", icon: <LayersIcon /> },
  { value: "seeds", label: "种子", icon: <BeanIcon /> },
  { value: "harvestablePlants", label: "植株", icon: <Flower2Icon /> },
];
export function listPresentation(view: View) {
  const entry = {
    items: { unit: "种植物", searchLabel: "搜索植物名称", placeholder: "搜索植物名称或拼音…" },
    series: { unit: "个系列", searchLabel: "搜索系列名称", placeholder: "搜索系列名称或拼音…" },
    seeds: { unit: "颗种子", searchLabel: "搜索种子名称", placeholder: "搜索种子名称或拼音…" },
    harvestablePlants: {
      unit: "种植株",
      searchLabel: "搜索植株名称",
      placeholder: "搜索植株名称或拼音…",
    },
  }[view];
  return {
    ...entry,
    ...(view === "series"
      ? collectionDisplayPresentation
      : itemDisplayPresentation({ showSubtitle: view !== "seeds" })),
  };
}
