import { Link } from "@tanstack/react-router";
import { XIcon } from "lucide-react";
import GithubIcon from "@/assets/icons/github.svg?react";
import { m } from "@/paraglide/messages.js";
import { InstallAppButton, useAppInstall } from "@/features/install-app/install-app-button";
import { LocaleSwitch } from "@/features/localization/locale-switch";
import { SiteNoticePopover } from "@/features/site-info/site-notice";
import { ThemeModeButton } from "@/features/theme/theme-mode-button";
import { navigationGroups, homeItem, primaryNavigation } from "./navigation";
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

const groups = [{ title: null, items: primaryNavigation }, ...navigationGroups];

export function AppSidebar({ activePath }: { activePath: string }) {
  const appInstall = useAppInstall();
  const { isMobile, setOpenMobile, state } = useSidebar();
  const compact = !isMobile && state === "collapsed";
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
          className="flex min-h-10 min-w-0 flex-1 items-center gap-3 rounded-xl px-2 outline-none group-data-[collapsible=icon]:justify-center focus-visible:ring-2 focus-visible:ring-sidebar-ring"
        >
          <img
            src="/logo.png"
            alt=""
            width={36}
            height={36}
            className="size-9 shrink-0 rounded-full object-cover"
          />
          <span className="min-w-0 font-heading text-lg/tight font-bold text-balance wrap-anywhere group-data-[collapsible=icon]:sr-only">
            {m.site_name()}
          </span>
        </Link>
        {isMobile && (
          <Button variant="ghost" size="icon-lg" aria-label={m.close()} onClick={closeDrawer}>
            <XIcon aria-hidden="true" strokeWidth={3} />
          </Button>
        )}
      </SidebarHeader>
      <SidebarContent>
        {groups.map((group) => (
          <SidebarGroup key={group.items[0].to}>
            {group.title && <SidebarGroupLabel>{group.title}</SidebarGroupLabel>}
            <SidebarMenu>
              {group.items.map(({ to, title, icon: Icon }) => (
                <SidebarMenuItem key={to}>
                  <SidebarMenuButton
                    isActive={activePath === to}
                    tooltip={compact ? title : undefined}
                    render={
                      <Link
                        to={to}
                        activeOptions={{
                          exact: group.items !== primaryNavigation || to === homeItem.to,
                        }}
                        onClick={closeDrawer}
                      />
                    }
                  >
                    <Icon aria-hidden="true" strokeWidth={2.3} />
                    <span className="group-data-[collapsible=icon]:sr-only">{title}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroup>
        ))}
      </SidebarContent>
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
