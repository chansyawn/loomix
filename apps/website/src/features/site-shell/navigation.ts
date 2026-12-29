import { m } from "@/paraglide/messages.js";
import { BookOpenTextIcon, HomeIcon, type LucideIcon } from "lucide-react";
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
import type { GameServer } from "@/features/game-server/servers";
import {
  omnidexItem,
  omnidexNavigation,
  omnidexTab,
  omnidexTabLabels,
} from "@/features/omnidex/list-navigation";
import { neighborsItem } from "@/features/neighbors/navigation";
import { shopsItem } from "@/features/shops/navigation";
import { seasonsItem } from "@/features/seasons/navigation";
import { starseaItem } from "@/features/starsea/navigation";
import { pageLocation } from "./page-location";
import { toolsNavigation } from "./tools-navigation";
import { vignettesItem } from "@/features/vignettes/navigation";

type MenuPath = Exclude<keyof FileRoutesByTo, `${string}$${string}`> | typeof designPath;

type MenuLabel = {
  title: string;
  icon: LucideIcon;
  compactTitle?: string;
};

type NavigationItem<Path extends string = string> = MenuLabel & { to: Path };

type ExternalItem = MenuLabel & {
  id: string;
  link: { href: string; target: string; rel: string };
  description: string;
};

type NavigationGroup<Path extends string = string> = {
  title: string;
  items: readonly NavigationItem<Path>[];
  externalItems?: (server: GameServer) => readonly ExternalItem[];
};

// 只在展示菜单时合并外链，站内路径匹配和详情返回仍使用页面列表。
export function menuItems(
  group: Pick<NavigationGroup, "items" | "externalItems">,
  server: GameServer,
) {
  return [
    ...group.items.map((item) => ({ ...item, id: item.to })),
    ...(group.externalItems?.(server) ?? []),
  ];
}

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

export const primaryNavigation = [
  homeItem,
  neighborsItem,
  seasonsItem,
  starseaItem,
  vignettesItem,
  shopsItem,
  {
    get title() {
      return m.nav_handbook();
    },
    to: "/handbook",
    icon: BookOpenTextIcon,
  },
] as const satisfies readonly NavigationItem<MenuPath>[];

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
