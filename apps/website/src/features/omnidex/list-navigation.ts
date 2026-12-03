import {
  ArmchairIcon,
  BugIcon,
  CookingPotIcon,
  PackageIcon,
  ShirtIcon,
  SproutIcon,
} from "lucide-react";
import { categoryNames } from "@loomix/schema/website-views/omnidex/category";

const omnidexTitle = "万象收藏";

export const catalogItem = {
  title: "全部",
  compactTitle: omnidexTitle,
  to: "/catalog",
  icon: PackageIcon,
} as const;

export const omnidexNavigation = {
  title: omnidexTitle,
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
