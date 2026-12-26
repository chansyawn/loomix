import { m } from "@/paraglide/messages.js";
import { HomeIcon, type LucideIcon } from "lucide-react";
import {
  useHydrated,
  useRouterState,
  type ParsedLocation,
  type RouterState,
} from "@tanstack/react-router";
import type { ComponentProps, ComponentType } from "react";
import type { FileRoutesByTo } from "@/routeTree.gen";
import { developmentNavigation, type designPath } from "@/features/dev/navigation";
import { listReturnLocation } from "@/features/entry-relations/list-origin";
import {
  omnidexItem,
  omnidexNavigation,
  omnidexTab,
  omnidexTabLabels,
} from "@/features/omnidex/list-navigation";
import { neighborsItem } from "@/features/neighbors/navigation";
import { seasonsItem } from "@/features/seasons/navigation";
import { starseaItem } from "@/features/starsea/navigation";
import { pageLocation } from "./page-location";
import { toolsNavigation } from "./tools-navigation";
import { vignettesItem } from "@/features/vignettes/navigation";

type MenuPath = Exclude<keyof FileRoutesByTo, `${string}$${string}`> | typeof designPath;

type NavigationItem<Path extends string = string> = {
  title: string;
  to: Path;
  icon: LucideIcon;
  compactTitle?: string;
};

type NavigationGroup<Path extends string = string> = {
  title: string;
  items: readonly NavigationItem<Path>[];
};

type SiteNavigation = {
  activePath: string;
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

export const primaryNavigation: readonly NavigationItem[] = [
  homeItem,
  neighborsItem,
  seasonsItem,
  starseaItem,
  vignettesItem,
] satisfies readonly NavigationItem<MenuPath>[];

export const navigationGroups: readonly NavigationGroup[] = [
  omnidexNavigation,
  toolsNavigation,
  ...(import.meta.env.DEV ? [developmentNavigation] : []),
] satisfies readonly NavigationGroup<MenuPath>[];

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
  const listSearch =
    originPath === omnidexItem.to
      ? listReturnLocation(location.state.listOrigin).search
      : location.search;
  return {
    activePath: activePath.replace(/\/$/, "") || homeItem.to,
    listTitle:
      activePath === omnidexItem.to ? omnidexTabLabels[omnidexTab(listSearch)]() : undefined,
    detailTitle: data?.title,
    ReturnLink: navigation?.ReturnLink,
  };
}

export function useSiteNavigation() {
  const hydrated = useHydrated();
  return useRouterState({ select: (state) => resolveSiteNavigation(state, hydrated) });
}

export function findNavigationItem(activePath: string) {
  const group = navigationGroups.find((entry) =>
    entry.items.some((item) => item.to === activePath),
  );
  const item = (group?.items ?? primaryNavigation).find((entry) => entry.to === activePath);
  return { group, item };
}
