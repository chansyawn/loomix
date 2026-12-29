import type { ReactNode } from "react";
import { useRouterState } from "@tanstack/react-router";
import { m } from "@/paraglide/messages.js";
import { PageFrame } from "@/features/wiki-pages/page-frame";
import { PageTabs } from "@/features/wiki-pages/page-tabs";
import { ToolWorkspaceLoading } from "@/features/wiki-pages/tool-workspace";
import { TabsContent } from "@/ui/components/tabs";
import { dyeingSearchSchema, type DyeingSearch } from "./search";

export function DyeingLayout({
  view,
  onViewChange,
  children,
  loading = false,
}: {
  view: DyeingSearch["view"];
  onViewChange?: (view: DyeingSearch["view"]) => void;
  children: ReactNode;
  loading?: boolean;
}) {
  return (
    <PageFrame title={m.nav_hair_dyeing()} mode="fill" loading={loading}>
      <div className="flex min-h-0 flex-1 flex-col pb-4">
        <PageTabs
          label={m.hair_recipe_lookup_method()}
          loading={loading}
          view={view}
          tabs={[
            { value: "color", label: m.lookup_by_hair() },
            { value: "flower", label: m.lookup_by_flower() },
          ]}
          onViewChange={onViewChange}
        >
          {children}
        </PageTabs>
      </div>
    </PageFrame>
  );
}

export function DyeingLoading() {
  const { view } = dyeingSearchSchema.parse(
    useRouterState({ select: (state) => state.location.search }),
  );
  return (
    <DyeingLayout loading view={view}>
      <TabsContent value={view} className="min-h-0">
        <span role="status" className="sr-only">
          {m.dyeing_recipes_loading()}
        </span>
        <ToolWorkspaceLoading layout={view === "color" ? "index" : "balanced"} />
      </TabsContent>
    </DyeingLayout>
  );
}
