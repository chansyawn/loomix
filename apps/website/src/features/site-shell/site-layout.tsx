import { AppSidebar } from "./app-sidebar";
import { lazyRouteComponent } from "@tanstack/react-router";
import { SiteHeader } from "./site-header";
import { useSiteNavigation } from "./navigation";
import { pageScrollId } from "./page-scroll";
import { SidebarProvider } from "./sidebar";
import { Suspense, useState, type ReactNode } from "react";
import { HeaderActionsContext } from "./header-actions";
import { HeaderLayoutContext, initialHeaderScript, useHeaderLayout } from "./header-layout";

const MarketDebugBar = import.meta.env.DEV
  ? lazyRouteComponent(() => import("@/features/dev/market-bar"), "MarketDebugBar")
  : null;

export function SiteLayout({ children }: { children: ReactNode }) {
  const [headerActions, setHeaderActions] = useState<HTMLDivElement | null>(null);
  const { headerRef, layout } = useHeaderLayout();
  const navigation = useSiteNavigation();
  return (
    <SidebarProvider>
      <AppSidebar activePath={navigation.activePath} />
      <HeaderLayoutContext value={layout}>
        <main
          data-slot="sidebar-inset"
          className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-clip bg-background journal-paper"
        >
          <div className="shrink-0 pt-[env(safe-area-inset-top)]">
            <SiteHeader ref={headerRef} actionsRef={setHeaderActions} {...navigation} />
            {MarketDebugBar && (
              <Suspense fallback={null}>
                <MarketDebugBar />
              </Suspense>
            )}
          </div>
          <div
            className="mb-[env(safe-area-inset-bottom)] min-h-0 flex-1 overflow-y-auto"
            data-scroll-restoration-id={pageScrollId}
          >
            <div className="mx-auto size-full max-w-7xl px-4 md:px-6">
              <HeaderActionsContext value={headerActions}>{children}</HeaderActionsContext>
            </div>
          </div>
        </main>
      </HeaderLayoutContext>
      <script dangerouslySetInnerHTML={{ __html: initialHeaderScript }} />
    </SidebarProvider>
  );
}
