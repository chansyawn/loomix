import { m } from "@/paraglide/messages.js";
import { CarrotIcon, CookingPotIcon, LayersIcon } from "lucide-react";
import type { ListTab } from "@/features/wiki-pages/list-page/page";
import { collectionDisplayPresentation } from "@/features/omnidex/collection-display-card";
import { itemDisplayPresentation } from "@/features/omnidex/item-display-card";
import type { DishView, View } from "./search";

export const title = m.nav_dishes;
export const tabs = (): ListTab<View>[] => [
  { value: "items", label: m.nav_dishes(), icon: <CookingPotIcon /> },
  { value: "ingredients", label: m.ingredients(), icon: <CarrotIcon /> },
  { value: "series", label: m.dish_series(), icon: <LayersIcon /> },
];
export function listPresentation(view: DishView) {
  const entry = {
    items: {
      unit: m.label_unit_dishes(),
      searchLabel: m.dish_search_name(),
      placeholder: m.dish_query_placeholder(),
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
