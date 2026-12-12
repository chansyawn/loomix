import { m } from "@/paraglide/messages.js";
import { ArmchairIcon, LayersIcon } from "lucide-react";
import type { ListTab } from "@/features/wiki-pages/list-page/page";
import { collectionDisplayPresentation } from "@/features/omnidex/collection-display-card";
import { itemDisplayPresentation } from "@/features/omnidex/item-display-card";
import type { View } from "./search";

export const title = m.nav_furniture;
export const tabs = (): ListTab<"items" | "sets">[] => [
  { value: "items", label: m.furniture_items(), icon: <ArmchairIcon /> },
  { value: "sets", label: m.furniture_sets(), icon: <LayersIcon /> },
];
export function listPresentation(view: View) {
  const entry = {
    items: {
      unit: m.furniture_item_unit(),
      searchLabel: m.furniture_item_search(),
      placeholder: m.furniture_item_placeholder(),
    },
    sets: {
      unit: m.furniture_set_unit(),
      searchLabel: m.furniture_set_search(),
      placeholder: m.furniture_set_placeholder(),
    },
  }[view];
  return {
    ...entry,
    ...(view === "items" ? itemDisplayPresentation() : collectionDisplayPresentation),
  };
}
