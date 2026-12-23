import { useState, type ReactNode } from "react";
import { m } from "@/paraglide/messages.js";
import { PageFrame } from "@/features/wiki-pages/page-frame";
import { PageTabs } from "@/features/wiki-pages/page-tabs";
import { ToolWorkspaceLoading } from "@/features/wiki-pages/tool-workspace";
import { TabsContent } from "@/ui/components/tabs";

export function DyeingLayout({
  children,
  loading = false,
  onOpenFlower,
}: {
  children: ReactNode;
  loading?: boolean;
  onOpenFlower?: () => void;
}) {
  const [view, setView] = useState("color");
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
            { value: "overview", label: m.color_overview() },
          ]}
          onViewChange={(value) => {
            setView(value);
            if (value === "flower") onOpenFlower?.();
          }}
        >
          {children}
        </PageTabs>
      </div>
    </PageFrame>
  );
}

export function DyeingLoading() {
  return (
    <DyeingLayout loading>
      <TabsContent value="color" className="min-h-0">
        <span role="status" className="sr-only">
          {m.dyeing_recipes_loading()}
        </span>
        <ToolWorkspaceLoading />
      </TabsContent>
    </DyeingLayout>
  );
}
