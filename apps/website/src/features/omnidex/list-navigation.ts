import { m } from "@/paraglide/messages.js";
import {
  ArmchairIcon,
  BoxesIcon,
  BugIcon,
  CookingPotIcon,
  PackageIcon,
  PaintRollerIcon,
  ShirtIcon,
  SproutIcon,
} from "lucide-react";

export const omnidexTabLabels = {
  items: m.nav_all_items,
  collections: m.completion_rewards,
  categories: m.quantity_rewards,
};

export type OmnidexTab = keyof typeof omnidexTabLabels;

export function omnidexTab(search: { view?: unknown; scope?: unknown }): OmnidexTab {
  if (search.view !== "rewards") return "items";
  return search.scope === "categories" ? "categories" : "collections";
}

export const omnidexItem = {
  get title() {
    return m.nav_all_items();
  },
  get compactTitle() {
    return m.nav_omnidex();
  },
  to: "/omnidex",
  icon: PackageIcon,
} as const;

export const omnidexNavigation = {
  get title() {
    return m.nav_omnidex();
  },
  items: [
    omnidexItem,
    {
      get title() {
        return m.nav_furniture();
      },
      to: "/furniture",
      icon: ArmchairIcon,
    },
    {
      get title() {
        return m.nav_plants();
      },
      to: "/plants",
      icon: SproutIcon,
    },
    {
      get title() {
        return m.nav_creatures();
      },
      to: "/creatures",
      icon: BugIcon,
    },
    {
      get title() {
        return m.nav_clothing();
      },
      to: "/clothing",
      icon: ShirtIcon,
    },
    {
      get title() {
        return m.nav_dishes();
      },
      to: "/dishes",
      icon: CookingPotIcon,
    },
    {
      get title() {
        return m.nav_miscellaneous();
      },
      get compactTitle() {
        return m.nav_miscellaneous_compact();
      },
      to: "/miscellaneous",
      icon: BoxesIcon,
    },
    {
      get title() {
        return m.nav_construction();
      },
      to: "/construction",
      icon: PaintRollerIcon,
    },
  ],
} as const;
