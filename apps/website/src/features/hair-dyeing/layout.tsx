import type { ReactNode } from "react";
import { m } from "@/paraglide/messages.js";
import { ToolPage } from "@/features/wiki-pages/tool-page";
import { Skeleton } from "@/ui/components/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/ui/components/tabs";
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
  return (
    <ToolPage title={m.nav_hair_dyeing()} loading={loading}>
      <Tabs
        className="@container/dyeing"
        defaultValue="color"
        onValueChange={(value) => {
          if (value === "flower") onOpenFlower?.();
        }}
      >
        <TabsList aria-label={m.hair_recipe_lookup_method()} className="mb-3">
          <TabsTrigger value="color" disabled={loading}>
            {m.lookup_by_hair()}
          </TabsTrigger>
          <TabsTrigger value="flower" disabled={loading}>
            {m.lookup_by_flower()}
          </TabsTrigger>
          <TabsTrigger value="overview" disabled={loading}>
            {m.color_overview()}
          </TabsTrigger>
        </TabsList>
        {children}
      </Tabs>
    </ToolPage>
  );
}

export function LookupFilters({ children }: { children: ReactNode }) {
  return <div className="mb-6 grid gap-2.5">{children}</div>;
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
        "mt-3 grid grid-cols-[repeat(auto-fit,minmax(min(100%,14rem),1fr))] gap-5 rounded-2xl bg-card py-4 @lg/dyeing:py-5",
        inset === "default" && "px-4 @lg/dyeing:px-5",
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
