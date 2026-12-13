import type { ReactNode } from "react";
import { RelationLinkState } from "@/features/entry-relations/relation-link-state";
import { useListOrigin } from "@/features/entry-relations/navigation";
import { DataSourceVersionProvider } from "@/features/site-info/data-source-version";
import { WikiLayout } from "@/features/site-shell/wiki-layout";

export function RootLayout({ children }: { children: ReactNode }) {
  const listOrigin = useListOrigin();
  return (
    <DataSourceVersionProvider>
      <WikiLayout>
        <RelationLinkState value={{ listOrigin }}>{children}</RelationLinkState>
      </WikiLayout>
    </DataSourceVersionProvider>
  );
}
