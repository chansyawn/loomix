import { OrbitIcon, HomeIcon, Trees, UsersRoundIcon } from "lucide-react";
import { omnidexNavigation } from "@/features/omnidex/list-navigation";
import { topicsNavigation } from "@/features/topics/navigation";

export const homeItem = { title: "首页", to: "/", icon: HomeIcon } as const;

export const navigationGroups = [omnidexNavigation, topicsNavigation] as const;

export const neighborsItem = { title: "友邻", to: "/neighbors", icon: UsersRoundIcon } as const;
export const starseaItem = { title: "星海", to: "/starsea", icon: OrbitIcon } as const;
export const vignettesItem = { title: "小栖地", to: "/vignettes", icon: Trees } as const;
