import { m } from "@/paraglide/messages.js";
import { BeanIcon, Flower2Icon, LayersIcon, SproutIcon } from "lucide-react";
import type { ListTab } from "@/features/wiki-pages/list-page/page";
import { collectionDisplayPresentation } from "../collection-display-card";
import { itemDisplayPresentation } from "../item-display-card";
import type { View } from "./search";

export const title = "植物";
export const tabs: ListTab<View>[] = [
  { value: "items", label: "植物单品", icon: <SproutIcon /> },
  { value: "series", label: "植物系列", icon: <LayersIcon /> },
  { value: "seeds", label: "种子", icon: <BeanIcon /> },
  { value: "stocks", label: "植株", icon: <Flower2Icon /> },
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
      unit: m.label_unit_plant_stages(),
      searchLabel: m.plant_stock_search(),
      placeholder: m.plant_stock_placeholder(),
    },
  }[view];
  return {
    ...entry,
    ...(view === "series"
      ? collectionDisplayPresentation
      : itemDisplayPresentation({ showSubtitle: view !== "seeds" })),
  };
}
