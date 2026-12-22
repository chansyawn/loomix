import { pageScrollId } from "@/features/site-shell/page-scroll";
import { useElementScrollRestoration } from "@tanstack/react-router";
import { useVirtualizer } from "@tanstack/react-virtual";
import { Fragment, useCallback, useLayoutEffect, useRef } from "react";
import type { Key, ReactNode } from "react";
import { cn } from "@/ui/lib/utils";
import { gridGeometry, gridRow } from "./grid-layout";
import type { CardSize, GridLayout } from "./grid-layout";
import { useScrollGeometry } from "./use-scroll-geometry";

interface GridProps<T> {
  rows: T[];
  getKey: (row: T) => Key;
  renderCard: (row: T) => ReactNode;
  layout: GridLayout;
  cardSize: CardSize;
}

export function CardGrid<T>({ rows, getKey, renderCard, layout }: Omit<GridProps<T>, "cardSize">) {
  return (
    <div className={layout.className}>
      {rows.map((row) => (
        <div key={getKey(row)} className="min-w-0 [&>div]:h-full">
          {renderCard(row)}
        </div>
      ))}
    </div>
  );
}

export function VirtualGrid<T>(props: GridProps<T>) {
  const { container, geometry } = useScrollGeometry<HTMLDivElement>();
  return (
    <div ref={container}>
      {geometry && geometry.width > 0 ? (
        <VirtualRows {...props} geometry={geometry} />
      ) : (
        <CardGrid
          {...props}
          rows={props.rows.slice(0, 4 * (props.layout.breakpoints.length + 1))}
        />
      )}
    </div>
  );
}

function VirtualRows<T>({
  rows,
  getKey,
  renderCard,
  layout,
  cardSize,
  geometry,
}: GridProps<T> & {
  geometry: { width: number; remSize: number; scrollMargin: number; scrollElement: HTMLDivElement };
}) {
  "use no memo";
  // Virtual v3 暴露的实例可变，每次滚动触发渲染时都需重新读取其范围。
  const { width, remSize, scrollMargin, scrollElement } = geometry;
  const { columns, gap, rowHeight } = gridGeometry(width, layout, cardSize, remSize);
  const measured = useRef({ width, rowHeight });
  const getItemKey = useCallback(
    (index: number) => JSON.stringify(gridRow(rows, index, columns).map(getKey)),
    [rows, columns, getKey],
  );
  const scrollEntry = useElementScrollRestoration({ id: pageScrollId });
  const virtualizer = useVirtualizer<HTMLDivElement, HTMLDivElement>({
    count: Math.ceil(rows.length / columns),
    getScrollElement: () => scrollElement,
    estimateSize: () => rowHeight,
    getItemKey,
    initialOffset: scrollEntry?.scrollY ?? scrollElement.scrollTop,
    scrollMargin,
    gap,
    overscan: 3,
  });
  useLayoutEffect(() => {
    if (measured.current.width === width && measured.current.rowHeight === rowHeight) return;
    measured.current = { width, rowHeight };
    virtualizer.measure();
  }, [virtualizer, width, rowHeight]);

  return (
    <div className="relative" style={{ height: virtualizer.getTotalSize() }}>
      {virtualizer.getVirtualItems().map((row) => (
        <div
          key={row.key}
          ref={virtualizer.measureElement}
          data-index={row.index}
          className={cn("absolute top-0 left-0 grid w-full", layout.virtualRowClassName)}
          style={{
            columnGap: gap,
            minHeight: rowHeight,
            gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
            transform: `translateY(${row.start - scrollMargin}px)`,
          }}
        >
          {gridRow(rows, row.index, columns).map((record) => (
            <Fragment key={getKey(record)}>{renderCard(record)}</Fragment>
          ))}
        </div>
      ))}
    </div>
  );
}
