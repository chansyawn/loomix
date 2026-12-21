import type { ComponentProps } from "react";
import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";
import { cn } from "cn";

export function Tabs({ className, ...props }: TabsPrimitive.Root.Props) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      className={cn("flex gap-2 data-horizontal:flex-col", className)}
      {...props}
    />
  );
}

export function revealTab(tab: Element) {
  const list = tab.parentElement;
  if (!list || list.scrollWidth <= list.clientWidth) return;

  const bounds = list.getBoundingClientRect();
  const { left, right } = tab.getBoundingClientRect();
  const inset = Number.parseFloat(getComputedStyle(list).scrollPaddingLeft);
  if (left < bounds.left + inset) list.scrollLeft += left - bounds.left - inset;
  else if (right > bounds.right - inset) list.scrollLeft += right - bounds.right + inset;
}

export function TabsList({ className, ...props }: ComponentProps<typeof TabsPrimitive.List>) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      className={cn(
        "-mx-3 inline-flex w-fit max-w-[calc(100%+1.5rem)] shrink-0 scroll-px-3 scrollbar-none items-center gap-1 overflow-x-auto p-1 scroll-fade-3 supports-[animation-timeline:scroll()]:not-has-focus-visible:scroll-fade-x data-vertical:flex-col data-vertical:items-stretch",
        className,
      )}
      {...props}
    />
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
      className={cn("flex-1 text-sm outline-none", className)}
      {...props}
    />
  );
}
