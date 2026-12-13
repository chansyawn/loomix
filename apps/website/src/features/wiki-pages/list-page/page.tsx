import type { ReactNode } from "react";
import { m } from "@/paraglide/messages.js";
import { TabsContent } from "@/ui/components/tabs";
import { PageFrame } from "../page-frame";
import { PageTabs, type PageTab } from "../page-tabs";
import type { ListLayout } from "./layout";

export function ListPage<V extends string>({
  title,
  layout,
  tabs,
  view,
  onViewChange,
  loading,
  children,
}: {
  title: string;
  layout: ListLayout;
  tabs?: PageTab<V>[];
  view?: V;
  onViewChange?: (value: V) => void;
  loading?: boolean;
  children: ReactNode;
}) {
  const content = <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">{children}</div>;
  return (
    <PageFrame title={title} mode={layout === "table" ? "fill" : "flow"} loading={loading}>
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
