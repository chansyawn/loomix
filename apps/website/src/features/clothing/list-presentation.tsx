import { sortOptions } from "./search";
import { m } from "@/paraglide/messages.js";
import { ShirtIcon, LayersIcon, SparklesIcon, UsersIcon, WrenchIcon } from "lucide-react";
import type { PageTab } from "@/features/wiki-pages/page-tabs";
import { categoryNames } from "@/features/omnidex/category";
import { itemDisplayPresentation } from "@/features/omnidex/display/item-display-card";
import { outfitDisplayPresentation } from "./card";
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
      unit: m.label_unit_appearances(),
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
    title: title(),
    tabs: tabs(),
    options: sortOptions(view),
    ...entry,
    ...(view === "outfits" ? outfitDisplayPresentation : itemDisplayPresentation()),
  };
}
