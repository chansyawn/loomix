import type { ComponentProps } from "react";
import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";
import { cn } from "cn";
import { ScrollStrip } from "./scroll-strip";

export function Tabs({ className, ...props }: TabsPrimitive.Root.Props) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      className={cn("flex gap-2 data-horizontal:flex-col", className)}
      {...props}
    />
  );
}

export function TabsList({ className, ...props }: ComponentProps<typeof TabsPrimitive.List>) {
  return (
    <ScrollStrip
      label={props["aria-label"]}
      className={cn("-mx-1 w-fit max-w-[calc(100%+0.5rem)] shrink-0", className)}
    >
      <TabsPrimitive.List
        data-slot="tabs-list"
        className="items-center gap-1 data-vertical:flex-col data-vertical:items-stretch"
        {...props}
      />
    </ScrollStrip>
  );
}

export function TabsTrigger({ className, ...props }: TabsPrimitive.Tab.Props) {
  return (
    <TabsPrimitive.Tab
      data-slot="tabs-trigger"
      className={cn("control-action flex-none data-vertical:justify-start", className)}
      {...props}
    />
  );
}

export function TabsContent({ className, ...props }: TabsPrimitive.Panel.Props) {
  return (
    <TabsPrimitive.Panel
      data-slot="tabs-content"
      className={cn("flex-1 type-body focus-visible:control-focus", className)}
      {...props}
    />
  );
}
