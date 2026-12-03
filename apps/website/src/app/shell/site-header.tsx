import { useRouterState } from "@tanstack/react-router";
import { NeighborsReturnLink } from "@/features/neighbors/navigation";
import { StarseaReturnLink } from "@/features/starsea/navigation";
import { VignetteReturnLink } from "@/features/vignettes/navigation";
import { OmnidexReturnLink, useOmnidexReturn } from "@/features/omnidex/navigation";
import { catalogEntryRouteId } from "@/features/omnidex/entry-location";
import { catalogItem, omnidexNavigation } from "@/features/omnidex/list-navigation";
import { topicsNavigation } from "@/features/topics/navigation";
import {
  navigationGroups,
  homeItem,
  neighborsItem,
  starseaItem,
  vignettesItem,
} from "./navigation";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/ui/components/breadcrumb";
import { Separator } from "@/ui/components/separator";
import { SidebarTrigger } from "@/ui/components/sidebar";
import type { Ref } from "react";
import { GlobalSearch } from "../../features/global-search/trigger";

export function SiteHeader({ actionsRef }: { actionsRef: Ref<HTMLDivElement> }) {
  const { pathname, detail, detailTitle } = useRouterState({
    select: (state) => {
      const data: unknown = state.matches.at(-1)?.loaderData;
      const record: unknown =
        data && typeof data === "object" && "record" in data ? data.record : data;
      return {
        pathname: state.location.pathname,
        detail: state.matches.some((match) => match.routeId === catalogEntryRouteId),
        detailTitle:
          record &&
          typeof record === "object" &&
          "name" in record &&
          typeof record.name === "string"
            ? record.name
            : undefined,
      };
    },
  });
  const { location: returnLocation } = useOmnidexReturn();
  const neighborDetail = /^\/neighbors\/[^/]+\/?$/.test(pathname);
  const starseaDetail = /^\/starsea\/islets\/[^/]+\/?$/.test(pathname);
  const vignetteDetail = /^\/vignettes\/[^/]+\/?$/.test(pathname);
  const listPath = detail ? returnLocation.to : pathname;
  const path = listPath.replace(/\/$/, "");
  const group = navigationGroups.find((entry) => entry.items.some((item) => item.to === path));
  const currentItem = group?.items.find((item) => item.to === path);
  const catalogList = !detail && currentItem === catalogItem;
  const title =
    currentItem?.title ??
    [homeItem, neighborsItem, starseaItem, vignettesItem].find((item) => item.to === pathname)
      ?.title ??
    "页面未找到";
  return (
    <header className="flex h-16 shrink-0 items-center gap-2 px-4">
      <SidebarTrigger className="-ml-1" aria-label="切换侧栏" />
      <Separator
        orientation="vertical"
        className="mr-2 data-vertical:h-4 data-vertical:self-center"
      />
      <Breadcrumb aria-label="页面导航" className="min-w-0">
        <BreadcrumbList className="flex-nowrap whitespace-nowrap">
          {group && (
            <>
              <BreadcrumbItem
                className={group === topicsNavigation ? undefined : "hidden md:inline-flex"}
              >
                {group.title}
              </BreadcrumbItem>
              <BreadcrumbSeparator
                className={group === topicsNavigation ? undefined : "hidden md:block"}
              />
            </>
          )}
          {detail && (
            <>
              <BreadcrumbItem>
                <BreadcrumbLink render={<OmnidexReturnLink />}>
                  {currentItem?.title ?? "全部"}
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
            </>
          )}
          {neighborDetail && (
            <>
              <BreadcrumbItem>
                <BreadcrumbLink render={<NeighborsReturnLink />}>友邻</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
            </>
          )}
          {starseaDetail && (
            <>
              <BreadcrumbItem>
                <BreadcrumbLink render={<StarseaReturnLink />}>{starseaItem.title}</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
            </>
          )}
          {vignetteDetail && (
            <>
              <BreadcrumbItem>
                <BreadcrumbLink render={<VignetteReturnLink />}>
                  {vignettesItem.title}
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
            </>
          )}
          <BreadcrumbItem className="min-w-0">
            <BreadcrumbPage className="min-w-0">
              {catalogList ? (
                <>
                  <span className="block truncate md:hidden">{omnidexNavigation.title}</span>
                  <span className="hidden truncate md:block">{title}</span>
                </>
              ) : (
                <span className="block truncate">
                  {detail || neighborDetail || starseaDetail || vignetteDetail
                    ? (detailTitle ?? "详情")
                    : title}
                </span>
              )}
            </BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
      <div className="ms-auto flex shrink-0 items-center gap-2">
        <GlobalSearch />
        <div ref={actionsRef} className="empty:hidden" />
      </div>
    </header>
  );
}
