import { m } from "@/paraglide/messages.js";
import { BugIcon, LayersIcon } from "lucide-react";
import type { ListTab } from "@/features/wiki-pages/list-page/page";
import { collectionDisplayPresentation } from "@/features/omnidex/collection-display-card";
import { itemDisplayPresentation } from "@/features/omnidex/item-display-card";
import type { View } from "./search";

export const title = m.nav_creatures;
export const tabs = (): ListTab<"items" | "series">[] => [
  { value: "items", label: m.nav_creatures(), icon: <BugIcon /> },
  { value: "series", label: m.creature_series(), icon: <LayersIcon /> },
];
export function listPresentation(view: View) {
  const entry = {
    items: {
      unit: m.label_unit_creatures(),
      searchLabel: m.creature_search_name(),
      placeholder: m.creature_query_placeholder(),
    },
    series: {
      unit: m.label_unit_series(),
      searchLabel: m.series_search_name(),
      placeholder: m.series_query_placeholder(),
    },
  }[view];
  return {
    ...entry,
    ...(view === "items" ? itemDisplayPresentation() : collectionDisplayPresentation),
  };
}
