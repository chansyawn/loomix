import { m } from "@/paraglide/messages.js";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/ui/components/breadcrumb";
import { SidebarTrigger } from "@/ui/components/sidebar";
import type { Ref } from "react";
import { GlobalSearch } from "@/features/global-search/trigger";
import { findNavigationItem, type useSiteNavigation } from "./navigation";

export function SiteHeader({
  actionsRef,
  activePath,
  detailTitle,
  ReturnLink,
}: ReturnType<typeof useSiteNavigation> & { actionsRef: Ref<HTMLDivElement> }) {
  const { group, item } = findNavigationItem(activePath);
  const hideGroupOnMobile = group?.hideTitleOnMobile || !!ReturnLink;
  const parentTitle = item?.title;
  const title = ReturnLink ? (detailTitle ?? m.detail()) : (parentTitle ?? m.not_found());
  return (
    <header className="flex h-12 shrink-0 items-center gap-2 px-3 md:h-14 md:px-5">
      <SidebarTrigger size="icon-lg" className="-ml-1" aria-label={m.sidebar_toggle()} />
      <Breadcrumb aria-label={m.breadcrumb()} className="min-w-0 flex-1">
        <BreadcrumbList className="flex-nowrap whitespace-nowrap">
          {group && (
            <>
              <BreadcrumbItem className={hideGroupOnMobile ? "hidden md:inline-flex" : undefined}>
                {group.title}
              </BreadcrumbItem>
              <BreadcrumbSeparator className={hideGroupOnMobile ? "hidden md:block" : undefined} />
            </>
          )}
          {ReturnLink && (
            <>
              <BreadcrumbItem className="min-w-0">
                <BreadcrumbLink className="min-w-0" render={<ReturnLink />}>
                  <span className="block truncate">{parentTitle}</span>
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
            </>
          )}
          <BreadcrumbItem className="min-w-0">
            <BreadcrumbPage className="min-w-0">
              {!ReturnLink && item?.compactTitle ? (
                <>
                  <span className="block truncate md:hidden">{item.compactTitle}</span>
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
        <div ref={actionsRef} className="empty:hidden" />
      </div>
    </header>
  );
}
