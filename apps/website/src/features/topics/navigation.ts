import { Flower2Icon, PaletteIcon, TagsIcon } from "lucide-react";
import { shopsPath } from "@/features/shops/location";

export const flowersItem = { title: "花卉杂交", to: "/flowers", icon: Flower2Icon } as const;

export const topicsNavigation = {
  title: "谷地工具",
  items: [
    { title: "染发配方", to: "/hair-dyeing", icon: PaletteIcon },
    flowersItem,
    { title: "商店", to: shopsPath, icon: TagsIcon },
  ],
} as const;
