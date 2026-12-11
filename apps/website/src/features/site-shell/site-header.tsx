import { m } from "@/paraglide/messages.js";
import { LocaleSwitch } from "@/features/localization/locale-switch";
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
import { GlobalSearch } from "@/features/global-search/trigger";
import {
  findNavigationItem,
  groupTitle,
  navigationTitle,
  type useSiteNavigation,
} from "./navigation";

export function SiteHeader({
  actionsRef,
  activePath,
  detailTitle,
  ReturnLink,
}: ReturnType<typeof useSiteNavigation> & { actionsRef: Ref<HTMLDivElement> }) {
  const { group, item } = findNavigationItem(activePath);
  const parentTitle = item && navigationTitle(item.to, item.title);
  const title = ReturnLink ? (detailTitle ?? m.detail()) : (parentTitle ?? m.not_found());
  return (
    <header className="flex h-16 shrink-0 items-center gap-2 px-4">
      <SidebarTrigger className="-ml-1" aria-label={m.sidebar_toggle()} />
      <Separator
        orientation="vertical"
        className="mr-2 data-vertical:h-4 data-vertical:self-center"
      />
      <Breadcrumb aria-label={m.breadcrumb()} className="min-w-0">
        <BreadcrumbList className="flex-nowrap whitespace-nowrap">
          {group && (
            <>
              <BreadcrumbItem
                className={group.hideTitleOnMobile ? "hidden md:inline-flex" : undefined}
              >
                {groupTitle(group)}
              </BreadcrumbItem>
              <BreadcrumbSeparator
                className={group.hideTitleOnMobile ? "hidden md:block" : undefined}
              />
            </>
          )}
          {ReturnLink && (
            <>
              <BreadcrumbItem>
                <BreadcrumbLink render={<ReturnLink />}>{parentTitle}</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
            </>
          )}
          <BreadcrumbItem className="min-w-0">
            <BreadcrumbPage className="min-w-0">
              {!ReturnLink && item?.compactTitle ? (
                <>
                  <span className="block truncate md:hidden">{m.nav_omnidex()}</span>
                  <span className="hidden truncate md:block">{title}</span>
                </>
              ) : (
                <span className="block truncate">{title}</span>
              )}
            </BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
      <div className="ms-auto flex shrink-0 items-center gap-2">
        <GlobalSearch />
        <LocaleSwitch />
        <div ref={actionsRef} className="empty:hidden" />
      </div>
    </header>
  );
}
