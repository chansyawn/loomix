import { m } from "@/paraglide/messages.js";
import { CarrotIcon, CookingPotIcon, LayersIcon } from "lucide-react";
import type { PageTab } from "@/features/wiki-pages/page-tabs";
import { wideCardPresentation } from "@/features/wiki-pages/list-page/wide-card";
import { itemDisplayPresentation } from "@/features/omnidex/display/item-display-card";
import { sortOptions, type View } from "./search";
import { ingredientSortOptions } from "./ingredients/search";

export const title = m.nav_dishes;
export const tabs = (): PageTab<View>[] => [
  { value: "items", label: m.nav_dishes(), icon: <CookingPotIcon /> },
  { value: "ingredients", label: m.ingredients(), icon: <CarrotIcon /> },
  { value: "series", label: m.dish_series(), icon: <LayersIcon /> },
];
export function listPresentation(view: View) {
  const ingredients = view === "ingredients";
  return {
    title: ingredients ? m.ingredients() : title(),
    searchLabel: {
      items: m.dish_search_name,
      ingredients: m.ingredient_search,
      series: m.series_search_name,
    }[view](),
    options: ingredients ? ingredientSortOptions() : sortOptions(view),
    ...(view === "series" ? wideCardPresentation : itemDisplayPresentation()),
  };
}
