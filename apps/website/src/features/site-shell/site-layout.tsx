import { AppSidebar } from "./app-sidebar";
import { SiteHeader } from "./site-header";
import { useSiteNavigation } from "./navigation";
import { pageScrollId } from "@/features/site-shell/page-scroll";
import { SidebarInset, SidebarProvider } from "@/ui/components/sidebar";
import { useState, type ReactNode } from "react";
import { HeaderActionsContext } from "@/features/site-shell/header-actions";

export function SiteLayout({ children }: { children: ReactNode }) {
  const [headerActions, setHeaderActions] = useState<HTMLDivElement | null>(null);
  const navigation = useSiteNavigation();
  return (
    <div className="pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] md:bg-sidebar">
      <SidebarProvider className="h-dvh overflow-hidden md:h-svh">
        <AppSidebar activePath={navigation.activePath} />
        <SidebarInset className="min-h-0 min-w-0 overflow-clip">
          <div className="peer/header shrink-0 pt-[env(safe-area-inset-top)]">
            <SiteHeader actionsRef={setHeaderActions} {...navigation} />
          </div>
          <div
            className="mb-[env(safe-area-inset-bottom)] min-h-0 flex-1 overflow-y-auto peer-has-[[data-detail-menu][aria-expanded=true]]/header:overflow-y-hidden"
            data-scroll-restoration-id={pageScrollId}
          >
            <div className="mx-auto size-full max-w-7xl px-4 md:px-6">
              <HeaderActionsContext value={headerActions}>{children}</HeaderActionsContext>
            </div>
          </div>
        </SidebarInset>
      </SidebarProvider>
    </div>
  );
}
