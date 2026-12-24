import { sortOptions } from "./search";
import { m } from "@/paraglide/messages.js";
import { ArmchairIcon, LayersIcon } from "lucide-react";
import type { PageTab } from "@/features/wiki-pages/page-tabs";
import { wideCardPresentation } from "@/features/wiki-pages/list-page/wide-card";
import { itemDisplayPresentation } from "@/features/omnidex/display/item-display-card";
import type { View } from "./search";

export const title = m.nav_furniture;
export const tabs = (): PageTab<"items" | "sets">[] => [
  { value: "items", label: m.furniture_items(), icon: <ArmchairIcon /> },
  { value: "sets", label: m.furniture_sets(), icon: <LayersIcon /> },
];
export function listPresentation(view: View) {
  const searchLabel = view === "items" ? m.furniture_item_search() : m.furniture_set_search();
  return {
    title: title(),
    tabs: tabs(),
    options: sortOptions(view),
    searchLabel,
    ...(view === "items" ? itemDisplayPresentation() : wideCardPresentation),
  };
}
