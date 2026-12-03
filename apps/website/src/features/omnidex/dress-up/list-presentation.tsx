import { ShirtIcon, LayersIcon, SparklesIcon, UsersIcon, WrenchIcon } from "lucide-react";
import type { ListTab } from "@/features/wiki-pages/list-page/page";
import { categoryNames } from "@loomix/schema/website-views/omnidex/category";
import { itemDisplayPresentation } from "../item-display-card";
import { outfitDisplayPresentation } from "./dress-up-card";
import type { View } from "./search";

export const title = categoryNames.dressUp;
export const tabs: ListTab<View>[] = [
  { value: "items", label: "穿搭", icon: <ShirtIcon /> },
  { value: "outfits", label: "套装", icon: <LayersIcon /> },
  { value: "appearances", label: "外观", icon: <SparklesIcon /> },
  { value: "neighborOutfit", label: categoryNames.neighborOutfit, icon: <UsersIcon /> },
  { value: "toolSkins", label: "工具皮肤", icon: <WrenchIcon /> },
];
export function listPresentation(view: View) {
  const entry = {
    items: { unit: "件单品", searchLabel: "搜索单品名称", placeholder: "搜索单品名称或拼音…" },
    outfits: { unit: "个套装", searchLabel: "搜索套装名称", placeholder: "搜索套装名称或拼音…" },
    appearances: {
      unit: "项外观",
      searchLabel: "搜索外观名称",
      placeholder: "搜索外观名称或拼音…",
    },
    neighborOutfit: {
      unit: "件友邻装扮",
      searchLabel: "搜索友邻装扮名称",
      placeholder: "搜索友邻装扮名称或拼音…",
    },
    toolSkins: {
      unit: "件工具皮肤",
      searchLabel: "搜索工具皮肤名称",
      placeholder: "搜索工具皮肤名称或拼音…",
    },
  }[view];
  return {
    ...entry,
    ...(view === "outfits" ? outfitDisplayPresentation : itemDisplayPresentation()),
  };
}
