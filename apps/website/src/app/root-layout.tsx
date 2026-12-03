import type { ReactNode } from "react";
import { RelationLinkState } from "@/features/entry-relations/relation-link-state";
import { useOmnidexOrigin } from "@/features/omnidex/navigation";
import { DataSourceVersionProvider } from "@/features/site-info/data-source-version";
import { WikiLayout } from "@/features/site-shell/wiki-layout";

export function RootLayout({ children }: { children: ReactNode }) {
  const omnidexOrigin = useOmnidexOrigin();
  return (
    <DataSourceVersionProvider>
      <WikiLayout>
        <RelationLinkState value={{ omnidexOrigin }}>{children}</RelationLinkState>
      </WikiLayout>
    </DataSourceVersionProvider>
  );
}
