import { CheckIcon, ChevronDownIcon, PanelLeftIcon } from "lucide-react";
import { useContext, type Ref } from "react";
import { GlobalSearch } from "@/features/global-search/trigger";
import { m } from "@/paraglide/messages.js";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/ui/components/breadcrumb";
import { Button } from "@/ui/components/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/ui/components/popover";
import { useSidebar } from "./sidebar";
import { cn } from "@/ui/lib/utils";
import { PageNavigationAction } from "./header-action";
import { HeaderLayoutContext } from "./header-layout";
import { findNavigationItem, type useSiteNavigation } from "./navigation";

type Navigation = ReturnType<typeof useSiteNavigation>;

const pathRow = "flex min-h-9 items-center gap-2 px-2.5 py-1.5 wrap-anywhere";

function HeaderBreadcrumb({ activePath, pageTitle, detailTitle, ReturnLink }: Navigation) {
  const layout = useContext(HeaderLayoutContext);
  const { group, item } = findNavigationItem(activePath);
  const parentTitle = pageTitle ?? item?.title;
  const title = ReturnLink ? (detailTitle ?? m.detail()) : (parentTitle ?? m.not_found());
  const renderCompactPath = layout === "collapsed" || layout === "initial";
  return (
    <Breadcrumb
      aria-label={m.breadcrumb()}
      className={cn(
        "relative flex min-w-0 flex-1 items-center",
        layout !== "collapsed" && "overflow-clip [overflow-clip-margin:4px]",
      )}
    >
      <BreadcrumbList className="w-max shrink-0 flex-nowrap whitespace-nowrap">
        {group && (
          <>
            <BreadcrumbItem>{group.title}</BreadcrumbItem>
            <BreadcrumbSeparator />
          </>
        )}
        {ReturnLink && (
          <>
            <BreadcrumbItem>
              <BreadcrumbLink className="flex min-h-10 items-center" render={<ReturnLink />}>
                {parentTitle}
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
          </>
        )}
        <BreadcrumbItem>
          <BreadcrumbPage>
            <span className="font-medium">{title}</span>
          </BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
      {renderCompactPath && !group && !ReturnLink && (
        <span data-compact-path="" className="truncate text-sm font-medium" aria-current="page">
          {title}
        </span>
      )}
      {renderCompactPath && (group || ReturnLink) && (
        <Popover key={activePath}>
          <PopoverTrigger
            data-compact-path=""
            render={
              <Button
                variant="ghost"
                className="relative -ms-1 min-w-0 shrink after:absolute after:inset-x-0 after:-inset-y-1"
              />
            }
          >
            <span className="truncate" aria-current="page">
              {title}
            </span>
            <ChevronDownIcon aria-hidden="true" data-icon="inline-end" />
          </PopoverTrigger>
          <PopoverContent
            align="start"
            size="sm"
            aria-label={m.breadcrumb()}
            className="max-h-(--available-height) w-fit max-w-(--available-width) min-w-40 overflow-y-auto overscroll-contain"
          >
            {group && <p className={cn(pathRow, "text-muted-foreground")}>{group.title}</p>}
            {ReturnLink && (
              <ReturnLink
                className={cn(
                  pathRow,
                  "rounded-lg outline-hidden hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                )}
              >
                {parentTitle}
              </ReturnLink>
            )}
            <p className={cn(pathRow, "justify-between font-medium")} aria-current="page">
              {title}
              <CheckIcon className="size-4 shrink-0" aria-hidden="true" />
            </p>
          </PopoverContent>
        </Popover>
      )}
    </Breadcrumb>
  );
}

export function SiteHeader({
  ref,
  actionsRef,
  ...navigation
}: Navigation & { ref: Ref<HTMLElement>; actionsRef: Ref<HTMLDivElement> }) {
  const layout = useContext(HeaderLayoutContext);
  const { toggleSidebar } = useSidebar();
  return (
    <header
      ref={ref}
      data-header-layout={layout === "initial" ? undefined : layout}
      className="flex h-12 shrink-0 items-center gap-2 px-3 md:h-14 md:px-5"
    >
      <Button
        data-slot="sidebar-trigger"
        variant="ghost"
        onClick={toggleSidebar}
        size="icon"
        className="relative -ml-1 after:absolute after:-inset-1"
        aria-label={m.sidebar_toggle()}
      >
        <PanelLeftIcon />
      </Button>
      <HeaderBreadcrumb {...navigation} />
      {layout === "initial" && navigation.ReturnLink && (
        <div inert className="hidden in-data-initial-detail-menu:flex">
          <PageNavigationAction />
        </div>
      )}
      <div ref={actionsRef} className="flex shrink-0 items-center gap-2 empty:hidden" />
      <GlobalSearch />
    </header>
  );
}
