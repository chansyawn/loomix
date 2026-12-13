import { sortOptions } from "./search";
import { m } from "@/paraglide/messages.js";
import { ArmchairIcon, LayersIcon } from "lucide-react";
import type { PageTab } from "@/features/wiki-pages/page-tabs";
import { furnitureSetPresentation } from "./card";
import { itemDisplayPresentation } from "@/features/omnidex/display/item-display-card";
import type { View } from "./search";

export const title = m.nav_furniture;
export const tabs = (): PageTab<"items" | "sets">[] => [
  { value: "items", label: m.furniture_items(), icon: <ArmchairIcon /> },
  { value: "sets", label: m.furniture_sets(), icon: <LayersIcon /> },
];
export function listPresentation(view: View) {
  const entry = {
    items: {
      searchLabel: m.furniture_item_search(),
      placeholder: m.furniture_item_placeholder(),
    },
    sets: {
      searchLabel: m.furniture_set_search(),
      placeholder: m.furniture_set_placeholder(),
    },
  }[view];
  return {
    title: title(),
    tabs: tabs(),
    options: sortOptions(view),
    ...entry,
    ...(view === "items" ? itemDisplayPresentation() : furnitureSetPresentation),
  };
}
