import type { ReactNode } from "react";
import { RelationLinkState } from "@/features/entry-relations/relation-link-state";
import { useListOrigin } from "@/features/entry-relations/navigation";
import { SiteLayout } from "@/features/site-shell/site-layout";

export function RootLayout({ children }: { children: ReactNode }) {
  const listOrigin = useListOrigin();
  return (
    <SiteLayout>
      <RelationLinkState value={{ listOrigin }}>{children}</RelationLinkState>
    </SiteLayout>
  );
}
