import { AppSidebar } from "@/app/shell/app-sidebar";
import { SiteHeader } from "@/app/shell/site-header";
import { wikiScrollId } from "@/app/wiki-scroll";
import { SidebarInset, SidebarProvider } from "@/ui/components/sidebar";
import { useState, type ReactNode } from "react";
import { RelationLinkState } from "@/ui/business/relation-link-state";
import { useOmnidexOrigin } from "../../features/omnidex/navigation";
import { DataSourceVersionProvider } from "./data-source-version";
import { HeaderActionsContext } from "../header-actions";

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
                <HeaderActionsContext value={headerActions}>
                  <WikiRelations>{children}</WikiRelations>
                </HeaderActionsContext>
              </div>
            </div>
          </SidebarInset>
        </SidebarProvider>
      </div>
    </DataSourceVersionProvider>
  );
}

function WikiRelations({ children }: { children: ReactNode }) {
  const omnidexOrigin = useOmnidexOrigin();
  return <RelationLinkState value={{ omnidexOrigin }}>{children}</RelationLinkState>;
}
