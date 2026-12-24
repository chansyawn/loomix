import { sortOptions } from "./search";
import { m } from "@/paraglide/messages.js";
import { ShirtIcon, LayersIcon, SparklesIcon, UsersIcon, WrenchIcon } from "lucide-react";
import type { PageTab } from "@/features/wiki-pages/page-tabs";
import { categoryNames } from "@/features/omnidex/category";
import { itemDisplayPresentation } from "@/features/omnidex/display/item-display-card";
import { portraitCardPresentation } from "@/features/wiki-pages/list-page/portrait-card";
import type { View } from "./search";

export const title = m.nav_clothing;
export const tabs = (): PageTab<View>[] => [
  { value: "items", label: m.clothing_items(), icon: <ShirtIcon /> },
  { value: "outfits", label: m.outfits(), icon: <LayersIcon /> },
  { value: "appearances", label: m.appearance(), icon: <SparklesIcon /> },
  { value: "neighborOutfit", label: categoryNames.neighborOutfit, icon: <UsersIcon /> },
  { value: "toolSkins", label: m.tool_skins(), icon: <WrenchIcon /> },
];
export function listPresentation(view: View) {
  const searchLabel = {
    items: m.clothing_search,
    outfits: m.outfit_search,
    appearances: m.appearance_search,
    neighborOutfit: m.neighbor_outfit_search,
    toolSkins: m.tool_skin_search,
  }[view]();
  return {
    title: title(),
    tabs: tabs(),
    options: sortOptions(view),
    searchLabel,
    ...(view === "outfits" ? portraitCardPresentation : itemDisplayPresentation()),
  };
}
