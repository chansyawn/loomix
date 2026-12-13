import type { ReactNode } from "react";
import { RelationLinkState } from "@/features/entry-relations/relation-link-state";
import { useListOrigin } from "@/features/entry-relations/navigation";
import { DataSourceVersionProvider } from "@/features/site-info/data-source-version";
import { SiteLayout } from "@/features/site-shell/site-layout";

export function RootLayout({ children }: { children: ReactNode }) {
  const listOrigin = useListOrigin();
  return (
    <DataSourceVersionProvider>
      <SiteLayout>
        <RelationLinkState value={{ listOrigin }}>{children}</RelationLinkState>
      </SiteLayout>
    </DataSourceVersionProvider>
  );
}
