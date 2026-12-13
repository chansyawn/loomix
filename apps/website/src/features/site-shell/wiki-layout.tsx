import { AppSidebar } from "./app-sidebar";
import { SiteHeader } from "./site-header";
import { useSiteNavigation } from "./navigation";
import { wikiScrollId } from "@/features/wiki-pages/wiki-scroll";
import { SidebarInset, SidebarProvider } from "@/ui/components/sidebar";
import { useState, type ReactNode } from "react";
import { HeaderActionsContext } from "@/features/wiki-pages/header-actions";

export function WikiLayout({ children }: { children: ReactNode }) {
  const [headerActions, setHeaderActions] = useState<HTMLDivElement | null>(null);
  const navigation = useSiteNavigation();
  return (
    <div className="pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] md:bg-sidebar">
      <SidebarProvider className="h-dvh overflow-hidden md:h-svh">
        <AppSidebar activePath={navigation.activePath} />
        <SidebarInset className="min-h-0 min-w-0 overflow-clip">
          <div className="shrink-0 pt-[env(safe-area-inset-top)]">
            <SiteHeader actionsRef={setHeaderActions} {...navigation} />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto" data-scroll-restoration-id={wikiScrollId}>
            <div className="container mx-auto px-4 pb-[env(safe-area-inset-bottom)] has-data-list-table:h-full md:px-6 2xl:max-w-7xl">
              <HeaderActionsContext value={headerActions}>{children}</HeaderActionsContext>
            </div>
          </div>
        </SidebarInset>
      </SidebarProvider>
    </div>
  );
}
