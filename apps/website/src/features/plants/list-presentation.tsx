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
  const entry = {
    items: {
      unit: m.label_unit_plants(),
      searchLabel: m.plant_search_name(),
      placeholder: m.plant_query_placeholder(),
    },
    series: {
      unit: m.label_unit_series(),
      searchLabel: m.series_search_name(),
      placeholder: m.series_query_placeholder(),
    },
    seeds: {
      unit: m.label_unit_seeds(),
      searchLabel: m.seed_search(),
      placeholder: m.seed_placeholder(),
    },
    stocks: {
      unit: m.label_unit_plant_stocks(),
      searchLabel: m.plant_stock_search(),
      placeholder: m.plant_stock_placeholder(),
    },
  }[view];
  return {
    title: title(),
    tabs: tabs(),
    options: sortOptions(view),
    ...entry,
    ...(view === "series" ? collectionDisplayPresentation : itemDisplayPresentation()),
  };
}
