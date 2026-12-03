import { ArmchairIcon, LayersIcon } from "lucide-react";
import type { ListTab } from "@/features/wiki-pages/list-page/page";
import { collectionDisplayPresentation } from "../collection-display-card";
import { itemDisplayPresentation } from "../item-display-card";
import type { View } from "./search";

export const title = "家具";
export const tabs: ListTab<"items" | "sets">[] = [
  { value: "items", label: "家具单件", icon: <ArmchairIcon /> },
  { value: "sets", label: "家具套组", icon: <LayersIcon /> },
];
export function listPresentation(view: View) {
  const entry = {
    items: { unit: "件家具", searchLabel: "搜索家具名称", placeholder: "搜索家具名称或拼音…" },
    sets: { unit: "个套组", searchLabel: "搜索套组名称", placeholder: "搜索套组名称或拼音…" },
  }[view];
  return {
    ...entry,
    ...(view === "items" ? itemDisplayPresentation() : collectionDisplayPresentation),
  };
}
