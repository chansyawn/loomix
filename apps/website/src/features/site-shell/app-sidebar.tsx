import { Link } from "@tanstack/react-router";
import { XIcon } from "lucide-react";
import GithubIcon from "@/assets/icons/github.svg?react";
import { m } from "@/paraglide/messages.js";
import { linkPressProps } from "@/features/entry-relations/links";
import { InstallAppButton, useAppInstall } from "@/features/install-app/install-app-button";
import { LocaleSwitch } from "@/features/localization/locale-switch";
import { site } from "@/features/site-info/site";
import { SiteMark } from "@/features/site-info/site-mark";
import { SiteNoticePopover } from "@/features/site-info/site-notice";
import { ThemeModeButton } from "@/features/theme/theme-mode-button";
import { navigationGroups, homeItem, primaryNavigation } from "./navigation";
import { ScrollableMenu } from "./scrollable-menu";
import { Button } from "@/ui/components/button";
import {
  Sidebar,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/ui/components/sidebar";

const groups = [{ title: null, items: primaryNavigation }, ...navigationGroups];

export function AppSidebar({ activePath }: { activePath: string }) {
  const appInstall = useAppInstall();
  const { isMobile, setOpenMobile } = useSidebar();
  const installButton = appInstall && <InstallAppButton {...appInstall} showLabel={isMobile} />;

  function closeDrawer() {
    if (isMobile) setOpenMobile(false);
  }

  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarHeader className="flex-row items-center">
        <Link
          to={homeItem.to}
          onClick={closeDrawer}
          aria-label={m.site_name()}
          className="grid min-h-12 min-w-0 flex-1 grid-cols-[3rem_1fr] items-center gap-2 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:ring-inset"
        >
          <SiteMark className="size-12 justify-self-center group-data-[collapsible=icon]:size-10" />
          <span data-sidebar="label" className="flex min-w-0 flex-col gap-0.5">
            <span className="font-heading text-lg/tight font-bold text-balance wrap-anywhere">
              {m.site_name()}
            </span>
            <span className="text-xs text-sidebar-foreground/70">{site.domain}</span>
          </span>
        </Link>
        {isMobile && (
          <Button variant="ghost" size="icon-lg" aria-label={m.close()} onClick={closeDrawer}>
            <XIcon aria-hidden="true" strokeWidth={3} />
          </Button>
        )}
      </SidebarHeader>
      <ScrollableMenu>
        {groups.map((group) => (
          <SidebarGroup key={group.items[0].to}>
            {group.title && (
              <SidebarGroupLabel>
                <span data-sidebar="label">{group.title}</span>
              </SidebarGroupLabel>
            )}
            <SidebarMenu>
              {group.items.map(({ to, title, icon: Icon }) => (
                <SidebarMenuItem key={to}>
                  <SidebarMenuButton
                    className="group-data-[collapsible=icon]:size-10!"
                    isActive={activePath === to}
                    tooltip={title}
                    render={
                      <Link
                        to={to}
                        {...linkPressProps}
                        activeOptions={{
                          exact: group.items !== primaryNavigation || to === homeItem.to,
                        }}
                        onClick={closeDrawer}
                      />
                    }
                  >
                    <Icon aria-hidden="true" strokeWidth={2.3} />
                    <span data-sidebar="label" className="group-data-[collapsible=icon]:sr-only">
                      {title}
                    </span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroup>
        ))}
      </ScrollableMenu>
      <SidebarFooter>
        <div className="flex items-center justify-between gap-1 group-data-[collapsible=icon]:flex-col">
          <LocaleSwitch />
          <ThemeModeButton />
          {!isMobile && installButton}
          <SiteNoticePopover />
          <Button
            variant="ghost"
            size="icon"
            nativeButton={false}
            aria-label="GitHub"
            title="GitHub"
            render={
              <a
                href="https://github.com/chansyawn/loomix"
                target="_blank"
                rel="noopener noreferrer"
              />
            }
          >
            <GithubIcon aria-hidden="true" className="size-4" />
          </Button>
        </div>
        {isMobile && installButton}
      </SidebarFooter>
    </Sidebar>
  );
}
