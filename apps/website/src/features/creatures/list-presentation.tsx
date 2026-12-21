import { sortOptions } from "./search";
import { m } from "@/paraglide/messages.js";
import { BugIcon, LayersIcon } from "lucide-react";
import type { PageTab } from "@/features/wiki-pages/page-tabs";
import { collectionDisplayPresentation } from "@/features/omnidex/display/collection-display-card";
import { itemDisplayPresentation } from "@/features/omnidex/display/item-display-card";
import type { View } from "./search";

export const title = m.nav_creatures;
export const tabs = (): PageTab<"items" | "series">[] => [
  { value: "items", label: m.nav_creatures(), icon: <BugIcon /> },
  { value: "series", label: m.creature_series(), icon: <LayersIcon /> },
];
export function listPresentation(view: View) {
  const searchLabel = view === "items" ? m.creature_search_name() : m.series_search_name();
  return {
    title: title(),
    tabs: tabs(),
    options: sortOptions(view),
    searchLabel,
    ...(view === "items" ? itemDisplayPresentation() : collectionDisplayPresentation),
  };
}
