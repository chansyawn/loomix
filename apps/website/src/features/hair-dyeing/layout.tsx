import { useState, type ReactNode } from "react";
import { m } from "@/paraglide/messages.js";
import { PageFrame } from "@/features/wiki-pages/page-frame";
import { Skeleton } from "@/ui/components/skeleton";
import { PageTabs } from "@/features/wiki-pages/page-tabs";
import { TabsContent } from "@/ui/components/tabs";
import { cn } from "@/ui/lib/utils";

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
    <PageFrame title={m.nav_hair_dyeing()} loading={loading}>
      <div className="@container/dyeing">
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

export function LookupFilters({ children }: { children: ReactNode }) {
  return <div className="mb-4 grid gap-2.5">{children}</div>;
}

export function MaterialPanel({
  label,
  children,
  inset = "default",
}: {
  label: string;
  children: ReactNode;
  inset?: "default" | "flush";
}) {
  return (
    <section
      aria-label={label}
      className={cn(
        "mt-4 grid grid-cols-[repeat(auto-fit,minmax(min(100%,14rem),1fr))] gap-4 rounded-2xl bg-card py-4",
        inset === "default" && "px-4",
      )}
    >
      {children}
    </section>
  );
}

export function DyeingLoading() {
  return (
    <DyeingLayout loading>
      <TabsContent value="color">
        <span role="status" className="sr-only">
          {m.dyeing_recipes_loading()}
        </span>
        <div aria-hidden="true">
          <LookupFilters>
            <Skeleton className="h-8 w-full max-w-96" />
            <Skeleton className="h-8 w-full max-w-64" />
          </LookupFilters>
          <div className="mb-5 flex items-center gap-3">
            <Skeleton className="size-14 shrink-0" />
            <div className="grid gap-1">
              <Skeleton className="h-7 w-24" />
              <Skeleton className="h-5 w-36" />
            </div>
          </div>
          <Skeleton className="mb-3 h-8 w-full max-w-64" />
          <MaterialPanel label={m.available_flowers()}>
            {[0, 1].map((index) => (
              <div key={index} className="grid gap-2">
                <Skeleton className="h-6 w-2/3" />
                <Skeleton className="h-12 w-full" />
              </div>
            ))}
          </MaterialPanel>
        </div>
      </TabsContent>
    </DyeingLayout>
  );
}
