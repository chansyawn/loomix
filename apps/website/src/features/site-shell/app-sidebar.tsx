import { createLink, Link } from "@tanstack/react-router";
import { LoaderCircleIcon, MessagesSquareIcon, XIcon } from "lucide-react";
import { useState, type ComponentProps } from "react";
import { feedbackCommunity, openFeedback } from "@/features/site-info/feedback";
import { m } from "@/paraglide/messages.js";
import { useAppInstall } from "@/features/install-app/app-install";
import { SiteMark } from "@/features/site-info/site-mark";
import { navigationGroups, homeItem, primaryNavigation } from "./navigation";
import { ScrollableMenu } from "@/ui/components/scrollable-menu";
import { SidebarTools } from "./sidebar-tools";
import { Button } from "@/ui/components/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ui/components/tooltip";
import { Sidebar, useSidebar } from "./sidebar";

const groups = [{ title: null, items: primaryNavigation }, ...navigationGroups];

const MenuLink = createLink(function MenuAnchor({
  current,
  ...props
}: ComponentProps<"a"> & { current: boolean }) {
  return <a {...props} data-sidebar="menu-button" aria-current={current ? "page" : undefined} />;
});

export function AppSidebar({ activePath }: { activePath: string }) {
  const appInstall = useAppInstall();
  const [loadingFeedback, setLoadingFeedback] = useState(false);
  const { isMobile, collapsed, setOpenMobile } = useSidebar();

  function closeDrawer() {
    if (isMobile) setOpenMobile(false);
  }

  return (
    <Sidebar>
      <div data-sidebar="header" className="flex items-center gap-2 py-2">
        <Link
          to={homeItem.to}
          onClick={closeDrawer}
          aria-label={`${m.site_name()} · ${homeItem.title}`}
          className="grid min-h-12 min-w-0 flex-1 grid-cols-[3rem_1fr] items-center gap-2 rounded-xl focus-visible:control-focus-inset"
        >
          <SiteMark className="size-9 justify-self-end" />
          <span data-sidebar="label" className="min-w-0 type-section text-balance wrap-anywhere">
            {m.site_name()}
          </span>
        </Link>
        {isMobile && (
          <Button iconOnly aria-label={m.close()} onClick={closeDrawer}>
            <XIcon aria-hidden="true" strokeWidth={3} />
          </Button>
        )}
      </div>
      <ScrollableMenu
        arrows
        data-sidebar="content"
        className="flex-1"
        label={m.navigation()}
        activeValue={activePath}
      >
        {groups.map((group) => (
          <div data-sidebar="group" key={group.items[0].to}>
            {group.title && (
              <div
                data-sidebar="group-label"
                className="flex h-7 items-center px-3 text-xs font-medium"
              >
                <span data-sidebar="label">{group.title}</span>
              </div>
            )}
            <ul>
              {group.items.map(({ to, title, icon: Icon }) => (
                <li key={to}>
                  <Tooltip
                    onOpenChange={(open, details) => {
                      if (!open || collapsed) return;
                      const label = details.trigger?.querySelector('[data-sidebar="label"]');
                      if (!label || label.scrollWidth <= label.clientWidth) details.cancel();
                    }}
                  >
                    <TooltipTrigger
                      render={
                        <MenuLink current={activePath === to} to={to} onClick={closeDrawer} />
                      }
                    >
                      <Icon aria-hidden="true" className="shrink-0" strokeWidth={2.3} />
                      <span data-sidebar="label" className="truncate">
                        {title}
                      </span>
                    </TooltipTrigger>
                    <TooltipContent side="right">{title}</TooltipContent>
                  </Tooltip>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </ScrollableMenu>
      <Tooltip disabled={!collapsed}>
        <TooltipTrigger
          render={
            <a
              data-sidebar="menu-button"
              className="mx-(--menu-inset) shrink-0 [--menu-height:2.25rem]"
              href={feedbackCommunity()}
              rel="noreferrer"
              aria-busy={loadingFeedback}
              aria-label={loadingFeedback ? m.loading() : m.feedback()}
              onClick={async (event) => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                event.preventDefault();
                if (loadingFeedback) return;
                setLoadingFeedback(true);
                try {
                  await openFeedback(closeDrawer);
                } finally {
                  setLoadingFeedback(false);
                }
              }}
            />
          }
        >
          {loadingFeedback ? (
            <LoaderCircleIcon aria-hidden="true" className="motion-safe:animate-spin" />
          ) : (
            <MessagesSquareIcon aria-hidden="true" className="shrink-0" strokeWidth={2.3} />
          )}
          <span data-sidebar="label" className="truncate">
            {m.feedback()}
          </span>
        </TooltipTrigger>
        <TooltipContent side="right">{m.feedback()}</TooltipContent>
      </Tooltip>
      <SidebarTools appInstall={appInstall} />
    </Sidebar>
  );
}
