import { m } from "@/paraglide/messages.js";
import { useEffect, useRef, useState } from "react";
import type { Key, ReactNode } from "react";
import { ChevronDownIcon, ChevronUpIcon } from "lucide-react";
import { Button } from "@/ui/components/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/ui/components/collapsible";

export function ExpandableGrid<T>({
  items,
  getKey,
  renderItem,
  label,
  unit,
}: {
  items: readonly T[];
  getKey: (item: T) => Key;
  renderItem: (item: T) => ReactNode;
  label: string;
  unit: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const [columnCount, setColumnCount] = useState(1);
  const gridRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;

    const updateColumns = () => {
      setColumnCount(getComputedStyle(grid).gridTemplateColumns.split(" ").length);
    };

    updateColumns();
    const observer = new ResizeObserver(updateColumns);
    observer.observe(grid);
    return () => observer.disconnect();
  }, [items.length]);

  if (items.length === 0) return null;
  const visibleCount = columnCount * 3;
  const hasMore = items.length > visibleCount;
  const renderItems = (entries: readonly T[]) =>
    entries.map((item) => (
      <div key={getKey(item)} className="min-w-0" role="listitem">
        {renderItem(item)}
      </div>
    ));

  return (
    <Collapsible open={expanded} onOpenChange={setExpanded}>
      <div className="flex flex-col items-start gap-2">
        <div
          ref={gridRef}
          className="grid w-full grid-cols-[repeat(auto-fill,minmax(min(100%,16rem),1fr))] gap-4"
          role="list"
        >
          {renderItems(items.slice(0, visibleCount))}
          {hasMore && (
            <CollapsibleContent className="contents data-closed:hidden">
              {renderItems(items.slice(visibleCount))}
            </CollapsibleContent>
          )}
        </div>
        {hasMore && (
          <CollapsibleTrigger render={<Button variant="ghost" size="lg" />}>
            {expanded ? (
              <ChevronUpIcon data-icon="inline-start" aria-hidden="true" />
            ) : (
              <ChevronDownIcon data-icon="inline-start" aria-hidden="true" />
            )}
            {expanded ? m.collapse_group({ label }) : m.expand_all({ label })} ·{" "}
            {m.list_total({ count: items.length, unit })}
          </CollapsibleTrigger>
        )}
      </div>
    </Collapsible>
  );
}
