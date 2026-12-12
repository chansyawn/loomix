import { m } from "@/paraglide/messages.js";
import { ShirtIcon, LayersIcon, SparklesIcon, UsersIcon, WrenchIcon } from "lucide-react";
import type { ListTab } from "@/features/wiki-pages/list-page/page";
import { categoryNames } from "../category";
import { itemDisplayPresentation } from "../item-display-card";
import { outfitDisplayPresentation } from "./dress-up-card";
import type { View } from "./search";

export const title = m.nav_dress_up;
export const tabs = (): ListTab<View>[] => [
  { value: "items", label: m.outfit(), icon: <ShirtIcon /> },
  { value: "outfits", label: m.outfit_set(), icon: <LayersIcon /> },
  { value: "appearances", label: m.appearance(), icon: <SparklesIcon /> },
  { value: "neighborOutfit", label: categoryNames.neighborOutfit, icon: <UsersIcon /> },
  { value: "toolSkins", label: m.tool_skins(), icon: <WrenchIcon /> },
];
export function listPresentation(view: View) {
  const entry = {
    items: {
      unit: m.label_unit_clothing(),
      searchLabel: m.clothing_search(),
      placeholder: m.clothing_placeholder(),
    },
    outfits: {
      unit: m.label_unit_outfits(),
      searchLabel: m.outfit_search(),
      placeholder: m.outfit_placeholder(),
    },
    appearances: {
      unit: m.label_unit_looks(),
      searchLabel: m.appearance_search(),
      placeholder: m.appearance_placeholder(),
    },
    neighborOutfit: {
      unit: m.label_unit_neighbor_outfits(),
      searchLabel: m.neighbor_outfit_search(),
      placeholder: m.neighbor_outfit_placeholder(),
    },
    toolSkins: {
      unit: m.label_unit_tool_skins(),
      searchLabel: m.tool_skin_search(),
      placeholder: m.tool_skin_placeholder(),
    },
  }[view];
  return {
    ...entry,
    ...(view === "outfits" ? outfitDisplayPresentation : itemDisplayPresentation()),
  };
}
