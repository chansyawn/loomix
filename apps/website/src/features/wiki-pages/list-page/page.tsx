import type { ReactNode } from "react";
import { m } from "@/paraglide/messages.js";
import { Skeleton } from "@/ui/components/skeleton";
import { TabsContent } from "@/ui/components/tabs";
import { PageFrame } from "../page-frame";
import { PageTabs, type PageTab } from "../page-tabs";
import type { ListLayout } from "./layout";
import { useListFocus } from "./use-list-focus";

export function ListPage<V extends string>({
  title,
  layout,
  tabs,
  tabPlaceholder,
  view,
  onViewChange,
  loading,
  children,
}: {
  title: string;
  layout: ListLayout;
  tabs?: PageTab<V>[];
  tabPlaceholder?: boolean;
  view?: V;
  onViewChange?: (value: V) => void;
  loading?: boolean;
  children: ReactNode;
}) {
  const focus = useListFocus(layout, loading);
  const content = (
    <div {...focus} data-list-page="" className="flex min-w-0 flex-col">
      {children}
    </div>
  );
  return (
    <PageFrame title={title} mode={layout === "table" ? "wide" : "flow"} loading={loading}>
      {loading && tabPlaceholder && <Skeleton className="mb-3 h-10 w-full max-w-lg shrink-0" />}
      {tabs && view !== undefined ? (
        <PageTabs
          label={m.list_views_aria({ title })}
          tabs={tabs}
          view={view}
          onViewChange={onViewChange}
          loading={loading}
        >
          <TabsContent key={view} value={view} className="flex min-h-0 min-w-0 flex-col">
            {content}
          </TabsContent>
        </PageTabs>
      ) : (
        content
      )}
    </PageFrame>
  );
}
