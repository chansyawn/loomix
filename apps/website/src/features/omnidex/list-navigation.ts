import {
  ArmchairIcon,
  BugIcon,
  CookingPotIcon,
  PackageIcon,
  ShirtIcon,
  SproutIcon,
} from "lucide-react";
import { categoryNames } from "./category";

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
