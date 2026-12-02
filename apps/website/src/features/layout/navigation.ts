import {
  ArmchairIcon,
  BugIcon,
  CookingPotIcon,
  Flower2Icon,
  OrbitIcon,
  HomeIcon,
  PackageIcon,
  PaletteIcon,
  ShirtIcon,
  SproutIcon,
  Trees,
  UsersRoundIcon,
} from "lucide-react";
import { categoryNames } from "../omnidex/category";

export const homeItem = { title: "首页", to: "/", icon: HomeIcon } as const;
export const catalogItem = { title: "全部", to: "/catalog", icon: PackageIcon } as const;

export const omnidexNavigation = {
  title: "万象收藏",
  items: [
    catalogItem,
    { title: "家具", to: "/furniture", icon: ArmchairIcon },
    { title: "植物", to: "/plants", icon: SproutIcon },
    { title: "生物", to: "/creatures", icon: BugIcon },
    { title: categoryNames.dressUp, to: "/dress-up", icon: ShirtIcon },
    { title: "烹饪", to: "/dishes", icon: CookingPotIcon },
    { title: "杂物", to: "/miscellaneous", icon: PackageIcon },
  ],
} as const;

export const flowersItem = { title: "花卉杂交", to: "/flowers", icon: Flower2Icon } as const;

export const topicsNavigation = {
  title: "谷地工具",
  items: [{ title: "染发配方", to: "/hair-dyeing", icon: PaletteIcon }, flowersItem],
} as const;

export const navigationGroups = [omnidexNavigation, topicsNavigation] as const;

export const neighborsItem = { title: "友邻", to: "/neighbors", icon: UsersRoundIcon } as const;
export const starseaItem = { title: "星海", to: "/starsea", icon: OrbitIcon } as const;
export const vignettesItem = { title: "小栖地", to: "/vignettes", icon: Trees } as const;
