import { pageScrollId } from "@/features/site-shell/page-scroll";
import { useElementScrollRestoration } from "@tanstack/react-router";
import { useVirtualizer } from "@tanstack/react-virtual";
import { Fragment, useCallback, useLayoutEffect, useRef } from "react";
import type { Key, ReactNode } from "react";
import { gridGeometry, gridRow, initialGridHeight } from "./grid-layout";
import type { CardSize, GridLayout } from "./grid-layout";
import { useScrollGeometry } from "./use-scroll-geometry";

interface GridProps<T> {
  rows: T[];
  getKey: (row: T) => Key;
  renderCard: (row: T) => ReactNode;
  layout: GridLayout;
}

type VirtualGridProps<T> = GridProps<T> & { cardSize: CardSize };

export function CardGrid<T>({
  rows,
  getKey,
  renderCard,
  layout,
  minHeight,
}: GridProps<T> & { minHeight?: string }) {
  return (
    <div className={layout.className} style={{ minHeight }}>
      {rows.map((row) => (
        <Fragment key={getKey(row)}>{renderCard(row)}</Fragment>
      ))}
    </div>
  );
}

export function VirtualGrid<T>(props: VirtualGridProps<T>) {
  const { container, geometry } = useScrollGeometry<HTMLDivElement>();
  const initialCount = 6 * (props.layout.breakpoints.length + 1);
  return (
    <div ref={container}>
      {geometry && geometry.width > 0 ? (
        <VirtualRows {...props} geometry={geometry} />
      ) : (
        <CardGrid
          {...props}
          rows={props.rows.slice(0, initialCount)}
          minHeight={
            props.rows.length > initialCount
              ? initialGridHeight(props.rows.length, props.cardSize)
              : undefined
          }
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
}: VirtualGridProps<T> & {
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
          className="absolute top-0 left-0 grid w-full"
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
