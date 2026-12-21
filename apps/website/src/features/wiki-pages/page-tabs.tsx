import type { ReactNode } from "react";
import { Tabs, TabsList, TabsTrigger } from "@/ui/components/tabs";

export interface PageTab<V extends string = string> {
  value: V;
  label: string;
  icon?: ReactNode;
}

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
  return (
    <Tabs
      className="min-h-0 flex-1"
      value={view}
      onValueChange={(value) => {
        const tab = tabs.find((item) => item.value === value);
        if (tab) onViewChange?.(tab.value);
      }}
    >
      <TabsList aria-label={label} className="mb-1">
        {tabs.map((tab) => (
          <TabsTrigger
            key={tab.value}
            value={tab.value}
            disabled={loading}
            className="@max-lg/page:[&>svg]:hidden"
          >
            {tab.icon}
            {tab.label}
          </TabsTrigger>
        ))}
      </TabsList>
      {children}
    </Tabs>
  );
}
