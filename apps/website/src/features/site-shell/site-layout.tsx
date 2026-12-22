import { AppSidebar } from "./app-sidebar";
import { SiteHeader } from "./site-header";
import { useSiteNavigation } from "./navigation";
import { pageScrollId } from "./page-scroll";
import { SidebarProvider } from "./sidebar";
import { useState, type ReactNode } from "react";
import { HeaderActionsContext } from "./header-actions";
import { HeaderLayoutContext, initialHeaderScript, useHeaderLayout } from "./header-layout";

export function SiteLayout({ children }: { children: ReactNode }) {
  const [headerActions, setHeaderActions] = useState<HTMLDivElement | null>(null);
  const { headerRef, layout } = useHeaderLayout();
  const navigation = useSiteNavigation();
  return (
    <SidebarProvider>
      <div
        data-slot="sidebar-wrapper"
        className="flex h-dvh min-h-svh overflow-hidden pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] md:h-svh md:bg-sidebar"
      >
        <AppSidebar activePath={navigation.activePath} />
        <HeaderLayoutContext value={layout}>
          <main
            data-slot="sidebar-inset"
            className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-clip bg-background journal-paper md:my-2 md:mr-2"
          >
            <div className="peer/header shrink-0 pt-[env(safe-area-inset-top)]">
              <SiteHeader ref={headerRef} actionsRef={setHeaderActions} {...navigation} />
            </div>
            <div
              className="mb-[env(safe-area-inset-bottom)] min-h-0 page-scroll flex-1 overflow-y-auto peer-has-[[data-detail-menu][aria-expanded=true]]/header:overflow-y-hidden has-data-list-toolbar:scrollbar-gutter-stable"
              data-scroll-restoration-id={pageScrollId}
            >
              <div className="mx-auto size-full max-w-7xl px-4 md:px-6">
                <HeaderActionsContext value={headerActions}>{children}</HeaderActionsContext>
              </div>
            </div>
          </main>
        </HeaderLayoutContext>
      </div>
      <script dangerouslySetInnerHTML={{ __html: initialHeaderScript }} />
    </SidebarProvider>
  );
}
