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
import { pageLocation } from "./page-location";
import { toolsNavigation } from "./tools-navigation";
import { vignettesItem } from "@/features/vignettes/navigation";

type NavigationItem = {
  title: string;
  to: string;
  icon: LucideIcon;
  compactTitle?: string;
};

type NavigationGroup = {
  title: string;
  items: readonly NavigationItem[];
};

type SiteNavigation = {
  activePath: string;
  title?: () => string;
  ReturnLink?: ComponentType<Omit<ComponentProps<"a">, "href">>;
  resolveOriginPath?: (location: ParsedLocation) => string | undefined;
};

export type DetailNavigationData = {
  title: string;
  activePath?: string;
};

declare module "@tanstack/react-router" {
  interface StaticDataRouteOption {
    siteNavigation?: SiteNavigation;
  }
}

export const homeItem = {
  get title() {
    return m.nav_home();
  },
  to: "/",
  icon: HomeIcon,
} as const;

export const primaryNavigation = [homeItem, neighborsItem, starseaItem, vignettesItem] as const;

export const navigationGroups = [
  omnidexNavigation,
  toolsNavigation,
] as const satisfies readonly NavigationGroup[];

export function resolveSiteNavigation(state: RouterState, hydrated: boolean) {
  const location = pageLocation(state);
  const match = state.matches.at(-1);
  const navigation = match?.staticData.siteNavigation;
  const loaderData = match?.loaderData;
  const data: DetailNavigationData | undefined =
    navigation && loaderData && typeof loaderData === "object" && "navigation" in loaderData
      ? loaderData.navigation
      : undefined;
  const originPath = hydrated ? navigation?.resolveOriginPath?.(location) : undefined;
  const activePath = originPath ?? data?.activePath ?? navigation?.activePath ?? location.pathname;
  return {
    activePath: activePath.replace(/\/$/, "") || homeItem.to,
    pageTitle: navigation?.title?.(),
    detailTitle: data?.title,
    ReturnLink: navigation?.ReturnLink,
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
