import { useEffect, useImperativeHandle, useRef, type ComponentProps } from "react";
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

function revealTab(tab: HTMLElement) {
  const list = tab.parentElement;
  if (!list || list.hasAttribute("data-vertical")) return;
  const width = list.clientWidth;
  if (!width || list.scrollWidth <= width) return;
  const left = tab.offsetLeft;
  const right = left + tab.offsetWidth;
  const inset = Math.min(
    Number.parseFloat(getComputedStyle(list).scrollPaddingLeft) || 0,
    Math.max(0, (width - tab.offsetWidth) / 2),
  );
  if (tab.offsetWidth > width || left < list.scrollLeft + inset) list.scrollLeft = left - inset;
  else if (right > list.scrollLeft + width - inset) list.scrollLeft = right - width + inset;
}

export function TabsList({ className, ref, ...props }: ComponentProps<typeof TabsPrimitive.List>) {
  const listRef = useRef<HTMLDivElement>(null);
  useImperativeHandle(ref, () => listRef.current!, []);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const revealCurrent = () => {
      const tab =
        list.querySelector<HTMLElement>('[role="tab"]:focus-visible') ??
        list.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
      if (tab) revealTab(tab);
    };
    const resize = new ResizeObserver(revealCurrent);
    resize.observe(list);
    for (const tab of list.children) resize.observe(tab);

    const changes = new MutationObserver((records) => {
      for (const record of records) {
        if (record.target !== list) continue;
        for (const tab of record.removedNodes) if (tab instanceof Element) resize.unobserve(tab);
        for (const tab of record.addedNodes) if (tab instanceof Element) resize.observe(tab);
      }
      revealCurrent();
    });
    changes.observe(list, { childList: true, subtree: true, attributeFilter: ["aria-selected"] });
    return () => {
      resize.disconnect();
      changes.disconnect();
    };
  }, []);

  return (
    <TabsPrimitive.List
      ref={listRef}
      data-slot="tabs-list"
      className={cn(
        "relative -mx-1 inline-flex w-fit max-w-[calc(100%+0.5rem)] shrink-0 items-center gap-1 p-1 data-horizontal:scroll-px-3 data-horizontal:scrollbar-none data-horizontal:overflow-x-auto data-horizontal:scroll-fade-3 data-horizontal:supports-[animation-timeline:scroll()]:scroll-fade-x data-vertical:flex-col data-vertical:items-stretch",
        className,
      )}
      {...props}
    />
  );
}

export function TabsTrigger({ className, onClick, onFocus, ...props }: TabsPrimitive.Tab.Props) {
  return (
    <TabsPrimitive.Tab
      data-slot="tabs-trigger"
      className={cn("control-action flex-none data-vertical:justify-start", className)}
      onFocus={(event) => {
        if (event.currentTarget.matches(":focus-visible")) revealTab(event.currentTarget);
        onFocus?.(event);
      }}
      onClick={(event) => {
        revealTab(event.currentTarget);
        onClick?.(event);
      }}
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
