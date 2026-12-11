import { localizedLabel } from "@/features/localization/display-label";
import { m } from "@/paraglide/messages.js";
import { useEffect, useRef, type ReactNode } from "react";
import { Badge } from "@/ui/components/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/ui/components/tabs";
import { cn } from "@/ui/lib/utils";

export interface ListTab<V extends string = string> {
  value: V;
  label: string;
  icon: ReactNode;
  count?: number;
}

const tabDecorationBreakpoints = {
  2: { icon: "@min-[16rem]:[&>svg]:block", count: "@min-[18rem]:inline-flex" },
  3: { icon: "@min-[19rem]:[&>svg]:block", count: "@sm:inline-flex" },
  4: { icon: "@min-[26rem]:[&>svg]:block", count: "@lg:inline-flex" },
  5: { icon: "@lg:[&>svg]:block", count: "@min-[38rem]:inline-flex" },
};

export function ListPage<V extends string>({
  title,
  tabs = [],
  view,
  onViewChange,
  loading = false,
  children,
}: {
  title: string;
  tabs?: ListTab<V>[];
  view?: V;
  onViewChange?: (value: V) => void;
  loading?: boolean;
  children: ReactNode;
}) {
  const tabCount = tabs.length;
  const decoration =
    tabDecorationBreakpoints[tabCount === 3 || tabCount === 4 ? tabCount : tabCount >= 5 ? 5 : 2];
  const tabStripRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const strip = tabStripRef.current;
    const list = strip?.querySelector('[role="tablist"]');
    const selected = list?.querySelector('[role="tab"][aria-selected="true"]');
    if (!strip || !list || !selected) return;

    const revealSelected = () => {
      const viewport = strip.getBoundingClientRect();
      const tab = selected.getBoundingClientRect();
      const inset = Number.parseFloat(getComputedStyle(strip).scrollPaddingLeft);
      const left = tab.left - viewport.left - inset;
      const right = tab.right - viewport.right + inset;
      if (left < 0) strip.scrollBy({ left });
      else if (right > 0) strip.scrollBy({ left: right });
    };
    revealSelected();
    const observer = new ResizeObserver(revealSelected);
    observer.observe(strip);
    observer.observe(list);
    return () => observer.disconnect();
  }, [view, tabCount]);

  return (
    <section
      className="@container pb-8"
      aria-busy={loading || undefined}
      aria-label={loading ? m.list_loading_aria({ title: localizedLabel(title) }) : undefined}
    >
      <div className="md:mb-4">
        <h1 className="sr-only text-3xl font-semibold tracking-tight md:not-sr-only">
          {localizedLabel(title)}
        </h1>
      </div>
      {tabCount > 0 ? (
        <Tabs
          value={view}
          onValueChange={(value) => {
            const tab = tabs.find((item) => item.value === value);
            if (tab) onViewChange?.(tab.value);
          }}
        >
          <div
            ref={tabStripRef}
            className="mb-1 w-fit max-w-full scroll-px-3 scrollbar-none overflow-x-auto rounded-2xl scroll-fade-3 supports-[animation-timeline:scroll()]:not-has-focus-visible:scroll-fade-x"
          >
            <TabsList
              aria-label={m.list_views_aria({ title: localizedLabel(title) })}
              className="w-max"
            >
              {tabs.map((tab) => (
                <TabsTrigger
                  key={tab.value}
                  value={tab.value}
                  disabled={loading}
                  className={cn("flex-none [&>svg]:hidden", decoration.icon)}
                >
                  {tab.icon}
                  {localizedLabel(tab.label)}
                  <Badge variant="secondary" className={cn("hidden", decoration.count)}>
                    {tab.count ?? "—"}
                  </Badge>
                </TabsTrigger>
              ))}
            </TabsList>
          </div>
          {tabs.map((tab) => (
            <TabsContent key={tab.value} value={tab.value}>
              {view === tab.value ? children : null}
            </TabsContent>
          ))}
        </Tabs>
      ) : (
        children
      )}
    </section>
  );
}
