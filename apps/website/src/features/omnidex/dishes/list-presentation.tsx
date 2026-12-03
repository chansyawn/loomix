import { CarrotIcon, CookingPotIcon, LayersIcon } from "lucide-react";
import type { ListTab } from "@/features/wiki-pages/list-page/page";
import { collectionDisplayPresentation } from "../collection-display-card";
import { itemDisplayPresentation } from "../item-display-card";
import type { DishView, View } from "./search";

export const title = "烹饪";
export const tabs: ListTab<View>[] = [
  { value: "items", label: "菜肴", icon: <CookingPotIcon /> },
  { value: "ingredients", label: "食材", icon: <CarrotIcon /> },
  { value: "series", label: "菜肴系列", icon: <LayersIcon /> },
];
export function listPresentation(view: DishView) {
  const entry = {
    items: { unit: "道菜肴", searchLabel: "搜索菜肴名称", placeholder: "搜索菜肴名称或拼音…" },
    series: { unit: "个系列", searchLabel: "搜索系列名称", placeholder: "搜索系列名称或拼音…" },
  }[view];
  return {
    ...entry,
    ...(view === "items" ? itemDisplayPresentation() : collectionDisplayPresentation),
  };
}
