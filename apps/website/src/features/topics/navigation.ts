import { Flower2Icon, LeafIcon, PaletteIcon, StoreIcon } from "lucide-react";
import { shopsPath } from "@/features/shops/location";

export const flowersItem = { title: "花卉杂交", to: "/flowers", icon: Flower2Icon } as const;
export const shopsItem = { title: "商店", to: shopsPath, icon: StoreIcon } as const;

export const topicsNavigation = {
  title: "谷地工具",
  items: [
    shopsItem,
    { title: "配肥", to: "/fertilizer-blend", icon: LeafIcon },
    flowersItem,
    { title: "染发配方", to: "/hair-dyeing", icon: PaletteIcon },
  ],
} as const;
