import { m } from "@/paraglide/messages.js";
import { HomeIcon, type LucideIcon } from "lucide-react";
import {
  useHydrated,
  useRouterState,
  type ParsedLocation,
  type RouterState,
} from "@tanstack/react-router";
import type { ComponentProps, ComponentType } from "react";
import { omnidexNavigation } from "@/features/omnidex/list-navigation";
import { neighborsItem } from "@/features/neighbors/navigation";
import { starseaItem } from "@/features/starsea/navigation";
import { toolsNavigation } from "@/features/tools/navigation";
import { vignettesItem } from "@/features/vignettes/navigation";

type NavigationItem = {
  title: string;
  to: string;
  icon: LucideIcon;
  compactTitle?: string;
};

type NavigationGroup = {
  title: string;
  hideTitleOnMobile?: boolean;
  items: readonly NavigationItem[];
};

type DetailNavigation = {
  activePath: string;
  ReturnLink: ComponentType<Omit<ComponentProps<"a">, "href">>;
  resolveOriginPath?: (location: ParsedLocation) => string | undefined;
};

export type DetailNavigationData = {
  title: string;
  activePath?: string;
};

declare module "@tanstack/react-router" {
  interface StaticDataRouteOption {
    detailNavigation?: DetailNavigation;
  }
}

export const homeItem = { title: "首页", to: "/", icon: HomeIcon } as const;

export const primaryNavigation = [homeItem, neighborsItem, starseaItem, vignettesItem] as const;

export const navigationGroups = [
  { ...omnidexNavigation, hideTitleOnMobile: true },
  toolsNavigation,
] as const satisfies readonly NavigationGroup[];

export function resolveSiteNavigation({ location, matches }: RouterState, hydrated: boolean) {
  const match = matches.at(-1);
  const detail = match?.staticData.detailNavigation;
  const loaderData = match?.loaderData;
  const data =
    detail && loaderData && typeof loaderData === "object" && "navigation" in loaderData
      ? loaderData.navigation
      : undefined;
  const originPath = hydrated ? detail?.resolveOriginPath?.(location) : undefined;
  const activePath = originPath ?? data?.activePath ?? detail?.activePath ?? location.pathname;
  return {
    activePath: activePath.replace(/\/$/, "") || homeItem.to,
    detailTitle: data?.title,
    ReturnLink: detail?.ReturnLink,
  };
}

export function useSiteNavigation() {
  const hydrated = useHydrated();
  return useRouterState({ select: (state) => resolveSiteNavigation(state, hydrated) });
}

export function findNavigationItem(activePath: string) {
  const groups: readonly NavigationGroup[] = navigationGroups;
  const primary: readonly NavigationItem[] = primaryNavigation;
  const group = groups.find((entry) => entry.items.some((item) => item.to === activePath));
  const item = (group?.items ?? primary).find((entry) => entry.to === activePath);
  return { group, item };
}

const navigationTitles: Record<string, () => string> = {
  "/": m.nav_home,
  "/catalog": m.nav_catalog,
  "/furniture": m.nav_furniture,
  "/plants": m.nav_plants,
  "/creatures": m.nav_creatures,
  "/dress-up": m.nav_dress_up,
  "/dishes": m.nav_dishes,
  "/miscellaneous": m.nav_miscellaneous,
  "/neighbors": m.nav_neighbors,
  "/starsea": m.nav_starsea,
  "/vignettes": m.nav_vignettes,
  "/shops": m.nav_shops,
  "/fertilizer": m.nav_fertilizer,
  "/flowers": m.nav_flowers,
  "/hair-dyeing": m.nav_hair_dyeing,
};

export function navigationTitle(path: string, fallback: string): string {
  return navigationTitles[path]?.() ?? fallback;
}

export function groupTitle(group: NavigationGroup): string {
  return group.items[0]?.to === catalogItemPath ? m.nav_omnidex() : m.nav_tools();
}

const catalogItemPath = omnidexNavigation.items[0].to;
