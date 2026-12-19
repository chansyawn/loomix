import { Link } from "@tanstack/react-router";
import { XIcon } from "lucide-react";
import GithubIcon from "@/assets/icons/github.svg?react";
import { m } from "@/paraglide/messages.js";
import { linkPressProps } from "@/features/entry-relations/links";
import { InstallAppButton, useAppInstall } from "@/features/install-app/install-app-button";
import { LocaleSwitch } from "@/features/localization/locale-switch";
import { SiteMark } from "@/features/site-info/site-mark";
import { SiteNoticePopover } from "@/features/site-info/site-notice";
import { ThemeModeButton } from "@/features/theme/theme-mode-button";
import { navigationGroups, homeItem, primaryNavigation } from "./navigation";
import { ScrollableMenu } from "./scrollable-menu";
import { SidebarToolButton } from "./sidebar-tool-button";
import { Button } from "@/ui/components/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ui/components/tooltip";
import { Sidebar, useSidebar } from "./sidebar";

const groups = [{ title: null, items: primaryNavigation }, ...navigationGroups];

export function AppSidebar({ activePath }: { activePath: string }) {
  const appInstall = useAppInstall();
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
          className="grid min-h-12 min-w-0 flex-1 grid-cols-[3rem_1fr] items-center gap-2 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        >
          <SiteMark className="size-9 justify-self-center group-data-collapsed/sidebar:size-7" />
          <span
            data-sidebar="label"
            className="min-w-0 font-heading text-lg/tight font-bold text-balance wrap-anywhere"
          >
            {m.site_name()}
          </span>
        </Link>
        {isMobile && (
          <Button variant="ghost" size="icon-lg" aria-label={m.close()} onClick={closeDrawer}>
            <XIcon aria-hidden="true" strokeWidth={3} />
          </Button>
        )}
      </div>
      <ScrollableMenu>
        {groups.map((group) => (
          <div data-sidebar="group" key={group.items[0].to}>
            {group.title && (
              <div
                data-sidebar="group-label"
                className="flex h-8 items-center px-3 text-xs font-medium"
              >
                <span data-sidebar="label">{group.title}</span>
              </div>
            )}
            <ul>
              {group.items.map(({ to, title, icon: Icon }) => (
                <li key={to}>
                  <Tooltip disabled={!collapsed}>
                    <TooltipTrigger
                      render={
                        <Link
                          data-sidebar="menu-button"
                          data-active={activePath === to ? "" : undefined}
                          to={to}
                          {...linkPressProps}
                          activeOptions={{
                            exact: group.items !== primaryNavigation || to === homeItem.to,
                          }}
                          onClick={closeDrawer}
                        />
                      }
                    >
                      <Icon aria-hidden="true" className="shrink-0" strokeWidth={2.3} />
                      <span
                        data-sidebar="label"
                        className="truncate group-data-collapsed/sidebar:sr-only"
                      >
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
      <div data-sidebar="footer" className="py-2">
        <div
          data-sidebar="tools"
          className="flex items-center gap-1.5 group-data-collapsed/sidebar:flex-col group-data-collapsed/sidebar:gap-1"
        >
          <LocaleSwitch />
          <ThemeModeButton />
          {appInstall && <InstallAppButton {...appInstall} />}
          <SiteNoticePopover />
          <SidebarToolButton
            label="GitHub"
            nativeButton={false}
            render={
              <a
                href="https://github.com/chansyawn/loomix"
                target="_blank"
                rel="noopener noreferrer"
              />
            }
          >
            <GithubIcon aria-hidden="true" />
          </SidebarToolButton>
        </div>
      </div>
    </Sidebar>
  );
}
