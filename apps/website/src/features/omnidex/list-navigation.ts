import { m } from "@/paraglide/messages.js";
import {
  ArmchairIcon,
  BugIcon,
  CookingPotIcon,
  PackageIcon,
  ShirtIcon,
  SproutIcon,
} from "lucide-react";

export const catalogItem = {
  get title() {
    return m.nav_catalog();
  },
  get compactTitle() {
    return m.nav_omnidex();
  },
  to: "/catalog",
  icon: PackageIcon,
} as const;

export const omnidexNavigation = {
  hideTitleOnMobile: true,
  get title() {
    return m.nav_omnidex();
  },
  items: [
    catalogItem,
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
        return m.nav_dress_up();
      },
      to: "/dress-up",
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
      to: "/miscellaneous",
      icon: PackageIcon,
    },
  ],
} as const;
