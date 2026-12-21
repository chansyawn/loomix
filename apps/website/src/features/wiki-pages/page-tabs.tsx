import { useEffect, useRef, type ReactNode } from "react";
import { revealTab, Tabs, TabsList, TabsTrigger } from "@/ui/components/tabs";
import { cn } from "@/ui/lib/utils";

export interface PageTab<V extends string = string> {
  value: V;
  label: string;
  icon?: ReactNode;
  count?: number | null;
}

const tabDecorationBreakpoints = {
  2: { icon: "@min-[16rem]:[&>svg]:block", count: "@min-[18rem]:inline-flex" },
  3: { icon: "@min-[19rem]:[&>svg]:block", count: "@sm:inline-flex" },
  4: { icon: "@min-[26rem]:[&>svg]:block", count: "@lg:inline-flex" },
  5: { icon: "@lg:[&>svg]:block", count: "@min-[38rem]:inline-flex" },
};

export function PageTabs<V extends string>({
  label,
  tabs,
  view,
  onViewChange,
  loading = false,
  children,
}: {
  label: string;
  tabs: PageTab<V>[];
  view: V;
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
    if (!strip) return;
    const revealSelected = () => {
      const tab =
        strip.querySelector('[role="tab"]:focus-visible') ??
        strip.querySelector('[aria-selected="true"]');
      if (tab) revealTab(tab);
    };
    const observer = new ResizeObserver(revealSelected);
    observer.observe(strip);
    for (const tab of strip.children) observer.observe(tab);
    return () => observer.disconnect();
  }, [view, tabCount]);

  return (
    <Tabs
      className="min-h-0 flex-1"
      value={view}
      onValueChange={(value) => {
        const tab = tabs.find((item) => item.value === value);
        if (tab) onViewChange?.(tab.value);
      }}
    >
      <TabsList ref={tabStripRef} aria-label={label} className="mb-1">
        {tabs.map((tab) => (
          <TabsTrigger
            key={tab.value}
            value={tab.value}
            disabled={loading}
            className={cn("[&>svg]:hidden", decoration.icon)}
          >
            {tab.icon}
            {tab.label}
            {tab.count !== undefined && (
              <span className={cn("hidden text-xs font-normal tabular-nums", decoration.count)}>
                {tab.count ?? "—"}
              </span>
            )}
          </TabsTrigger>
        ))}
      </TabsList>
      {children}
    </Tabs>
  );
}
