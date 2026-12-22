import { useLayoutEffect, useRef, useState, type Key, type ReactNode } from "react";
import { m } from "@/paraglide/messages.js";
import { cn } from "@/ui/lib/utils";
import { visibleEntryCount } from "@/ui/lib/visible-entry-count";
import { Button } from "./button";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "./popover";

type ListLayout = "grid" | "wrap" | "list";

export function OverflowListTrigger({
  label,
  count,
  remaining,
  className,
}: {
  label: string;
  count: number;
  remaining: number;
  className?: string;
}) {
  return (
    <PopoverTrigger
      openOnHover
      aria-label={`+${remaining} · ${m.entry_more({ label, count })}`}
      render={<Button size="sm" className={className} />}
    >
      +{remaining}
    </PopoverTrigger>
  );
}

export function OverflowListContent({
  label,
  count,
  layout = "grid",
  previewWidth = 0,
  children,
}: {
  label: string;
  count: number;
  layout?: ListLayout;
  previewWidth?: number;
  children: ReactNode;
}) {
  return (
    <PopoverContent
      align="start"
      className={cn(
        "max-h-[min(28rem,var(--available-height))] gap-2 p-3",
        layout === "grid" && "w-96",
        layout === "list" && "w-80",
        layout === "wrap" && "w-max max-w-[min(24rem,var(--available-width))]",
      )}
    >
      <PopoverTitle className="flex shrink-0 items-baseline justify-between gap-3 px-1 text-sm wrap-anywhere">
        {label}
        <span className="shrink-0 font-normal text-muted-foreground tabular-nums">{count}</span>
      </PopoverTitle>
      <ul
        className={cn(
          "min-h-0 gap-y-1 overflow-y-auto overscroll-contain p-1 wrap-anywhere whitespace-normal",
          layout === "grid" && "grid gap-x-2",
          layout === "wrap" && "flex flex-wrap items-center gap-x-3",
          layout === "list" && "grid grid-cols-1",
        )}
        style={
          layout === "grid"
            ? {
                gridTemplateColumns: `repeat(auto-fit, minmax(min(100%, max(10rem, ${previewWidth}px + 1rem)), 1fr))`,
              }
            : undefined
        }
      >
        {children}
      </ul>
    </PopoverContent>
  );
}

type OverflowListProps<Item> = {
  label: string;
  items: readonly Item[];
  getKey: (item: Item, index: number) => Key;
  renderItem: (item: Item, mode: "single" | "preview" | "expanded") => ReactNode;
  lines?: 1 | 2;
  layout?: ListLayout;
};

export function OverflowList<Item>(props: OverflowListProps<Item>) {
  const { items, renderItem } = props;
  if (items.length === 0) return null;
  if (items.length === 1) return renderItem(items[0]!, "single");
  return <CollapsibleList {...props} />;
}

function CollapsibleList<Item>({
  label,
  items,
  getKey,
  renderItem,
  lines = 2,
  layout = "grid",
}: OverflowListProps<Item>) {
  const listRef = useRef<HTMLUListElement>(null);
  const moreRef = useRef<HTMLLIElement>(null);
  const [visible, setVisible] = useState<number | null>(null);
  const [previewWidth, setPreviewWidth] = useState(0);

  useLayoutEffect(() => {
    const list = listRef.current;
    const more = moreRef.current;
    if (!list || !more) return;
    const entries = Array.from(list.children).slice(0, items.length);
    const measure = () => {
      const widths = entries.map((entry) => entry.getBoundingClientRect().width);
      if (layout === "grid") setPreviewWidth(Math.max(0, ...widths));
      setVisible(
        visibleEntryCount(
          widths,
          list.getBoundingClientRect().width,
          Number.parseFloat(getComputedStyle(list).columnGap),
          more.getBoundingClientRect().width,
          lines,
        ),
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    for (const element of [list, more, ...entries]) observer.observe(element);
    return () => observer.disconnect();
  }, [items, layout, lines]);

  const compactFirst = lines === 1 && visible === 0;
  const remaining = items.length - (compactFirst ? 1 : (visible ?? items.length));
  return (
    <ul
      ref={listRef}
      className={cn(
        "relative flex min-w-0 items-center gap-x-3 gap-y-0.5",
        lines === 2 && "flex-wrap",
        visible === null && (lines === 1 ? "max-h-8 overflow-clip" : "max-h-12.5 overflow-clip"),
      )}
    >
      {items.map((item, index) => {
        const hidden = visible !== null && index >= visible;
        return (
          <li
            key={getKey(item, index)}
            inert={hidden}
            className={cn(
              "flex min-h-6 w-max max-w-full min-w-0 shrink-0 items-center",
              hidden && "invisible absolute inset-s-0 top-0",
            )}
          >
            {renderItem(item, "preview")}
          </li>
        );
      })}
      {compactFirst && (
        <li className="flex min-w-0 flex-1 items-center">{renderItem(items[0]!, "preview")}</li>
      )}
      <li
        ref={moreRef}
        className={cn(
          "grid max-w-full shrink-0 tabular-nums",
          remaining <= 0 && "invisible absolute inset-s-0 top-0",
        )}
      >
        <span
          aria-hidden="true"
          className="invisible col-start-1 row-start-1 px-2 text-sm font-medium"
        >
          +{items.length}
        </span>
        {remaining > 0 && (
          <Popover>
            <OverflowListTrigger
              label={label}
              count={items.length}
              remaining={remaining}
              className="col-start-1 row-start-1 w-full"
            />
            <OverflowListContent
              label={label}
              count={items.length}
              layout={layout}
              previewWidth={previewWidth}
            >
              {items.map((item, index) => (
                <li key={getKey(item, index)} className="min-w-0">
                  {renderItem(item, "expanded")}
                </li>
              ))}
            </OverflowListContent>
          </Popover>
        )}
      </li>
    </ul>
  );
}
