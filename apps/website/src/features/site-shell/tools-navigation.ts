import { Flower2Icon, LeafIcon, PaletteIcon, StoreIcon } from "lucide-react";
import { shopsPath } from "@/features/shops/location";
import { m } from "@/paraglide/messages.js";

export const flowersItem = {
  get title() {
    return m.nav_flowers();
  },
  get compactTitle() {
    return m.nav_flowers_compact();
  },
  to: "/flowers",
  icon: Flower2Icon,
} as const;
export const shopsItem = {
  get title() {
    return m.nav_shops();
  },
  to: shopsPath,
  icon: StoreIcon,
} as const;

export const toolsNavigation = {
  get title() {
    return m.nav_tools();
  },
  items: [
    shopsItem,
    {
      get title() {
        return m.nav_fertilizer();
      },
      get compactTitle() {
        return m.nav_fertilizer_compact();
      },
      to: "/fertilizer",
      icon: LeafIcon,
    },
    flowersItem,
    {
      get title() {
        return m.nav_hair_dyeing();
      },
      get compactTitle() {
        return m.nav_hair_dyeing_compact();
      },
      to: "/hair-dyeing",
      icon: PaletteIcon,
    },
  ],
} as const;
