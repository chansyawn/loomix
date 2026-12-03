import { Flower2Icon, PaletteIcon } from "lucide-react";

export const flowersItem = { title: "花卉杂交", to: "/flowers", icon: Flower2Icon } as const;

export const topicsNavigation = {
  title: "谷地工具",
  items: [{ title: "染发配方", to: "/hair-dyeing", icon: PaletteIcon }, flowersItem],
} as const;
