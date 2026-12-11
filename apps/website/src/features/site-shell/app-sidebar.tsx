import { Link } from "@tanstack/react-router";
import GithubIcon from "@/assets/icons/github.svg?react";
import { m } from "@/paraglide/messages.js";
import { site } from "@/features/site-info/site";
import { InstallAppButton, useAppInstall } from "@/features/install-app/install-app-button";
import { SiteNoticePopover } from "@/features/site-info/site-notice";
import { ThemeModeButton } from "@/features/theme/theme-mode-button";
import {
  navigationGroups,
  homeItem,
  primaryNavigation,
  navigationTitle,
  groupTitle,
} from "./navigation";
import { Button } from "@/ui/components/button";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/ui/components/sidebar";

export function AppSidebar({ activePath }: { activePath: string }) {
  const appInstall = useAppInstall();
  const { isMobile, setOpenMobile } = useSidebar();
  return (
    <Sidebar variant="inset">
      <SidebarHeader>
        <Link
          to={homeItem.to}
          className="flex h-12 min-w-0 items-center gap-3 rounded-lg px-2 text-[15px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
        >
          <img
            src="/logo.png"
            alt=""
            width={40}
            height={40}
            className="size-10 shrink-0 rounded-full object-cover"
          />
          <span className="flex min-w-0 flex-col gap-1">
            <span className="truncate leading-none">{m.site_name()}</span>
            <span className="truncate text-xs leading-none font-normal text-sidebar-foreground/65">
              {site.domain}
            </span>
          </span>
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarMenu>
            {primaryNavigation.map(({ to, title, icon: Icon }) => (
              <SidebarMenuItem key={to}>
                <SidebarMenuButton
                  render={
                    <Link
                      to={to}
                      data-active={activePath === to || undefined}
                      activeOptions={{ exact: to === homeItem.to }}
                    />
                  }
                >
                  <Icon />
                  <span>{navigationTitle(to, title)}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroup>
        {navigationGroups.map((group) => (
          <SidebarGroup key={group.title}>
            <SidebarGroupLabel>{groupTitle(group)}</SidebarGroupLabel>
            <SidebarMenu>
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <SidebarMenuItem key={item.to}>
                    <SidebarMenuButton
                      render={
                        <Link
                          to={item.to}
                          data-active={activePath === item.to || undefined}
                          onClick={() => {
                            if (isMobile) setOpenMobile(false);
                          }}
                          activeOptions={{ exact: true }}
                        />
                      }
                    >
                      <Icon />
                      <span>{navigationTitle(item.to, item.title)}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarFooter>
        <div className="flex flex-wrap items-center gap-1 px-2">
          <ThemeModeButton />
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
          <SiteNoticePopover />
          {appInstall && <InstallAppButton {...appInstall} />}
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
