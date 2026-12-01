import { AppSidebar } from "@/features/layout/app-sidebar";
import { SiteHeader } from "@/features/layout/site-header";
import { wikiScrollId } from "@/infrastructure/wiki-scroll";
import { SidebarInset, SidebarProvider } from "@/ui/components/sidebar";
import { useState } from "react";
import { DataSourceVersionProvider } from "./data-source-version";
import { HeaderActionsContext } from "./header-actions";

export function WikiLayout({ children }: { children: React.ReactNode }) {
  const [headerActions, setHeaderActions] = useState<HTMLDivElement | null>(null);
  return (
    <DataSourceVersionProvider>
      <div className="pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]">
        <SidebarProvider className="h-dvh overflow-hidden md:h-svh">
          <AppSidebar />
          <SidebarInset className="min-h-0 min-w-0 overflow-clip">
            <div className="shrink-0 pt-[env(safe-area-inset-top)]">
              <SiteHeader actionsRef={setHeaderActions} />
            </div>
            <div
              className="min-h-0 flex-1 overflow-y-auto"
              data-scroll-restoration-id={wikiScrollId}
            >
              <div className="container mx-auto px-4 pb-[env(safe-area-inset-bottom)] md:px-6 2xl:max-w-7xl">
                <HeaderActionsContext value={headerActions}>{children}</HeaderActionsContext>
              </div>
            </div>
          </SidebarInset>
        </SidebarProvider>
      </div>
    </DataSourceVersionProvider>
  );
}
