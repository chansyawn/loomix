import { sortOptions } from "./search";
import { m } from "@/paraglide/messages.js";
import { BeanIcon, Flower2Icon, LayersIcon, SproutIcon } from "lucide-react";
import type { PageTab } from "@/features/wiki-pages/page-tabs";
import { collectionDisplayPresentation } from "@/features/omnidex/display/collection-display-card";
import { itemDisplayPresentation } from "@/features/omnidex/display/item-display-card";
import type { View } from "./search";

export const title = m.nav_plants;
export const tabs = (): PageTab<View>[] => [
  { value: "items", label: m.plant_items(), icon: <SproutIcon /> },
  { value: "series", label: m.plant_series(), icon: <LayersIcon /> },
  { value: "seeds", label: m.seeds(), icon: <BeanIcon /> },
  { value: "stocks", label: m.plant_stocks(), icon: <Flower2Icon /> },
];
export function listPresentation(view: View) {
  const searchLabel = {
    items: m.plant_search_name,
    series: m.series_search_name,
    seeds: m.seed_search,
    stocks: m.plant_stock_search,
  }[view]();
  return {
    title: title(),
    tabs: tabs(),
    options: sortOptions(view),
    searchLabel,
    ...(view === "series" ? collectionDisplayPresentation : itemDisplayPresentation()),
  };
}
