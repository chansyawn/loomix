import { pageScrollId } from "@/features/site-shell/page-scroll";
import { useElementScrollRestoration } from "@tanstack/react-router";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useCallback, useLayoutEffect, useRef } from "react";
import type { Key, ReactNode } from "react";
import { gridGeometry, gridRow, initialGridHeight } from "./grid-layout";
import type { CardSize, GridLayout } from "./grid-layout";
import { useScrollGeometry } from "./use-scroll-geometry";
import { useReturningGridRow } from "./use-list-focus";

interface GridProps<T> {
  rows: T[];
  getKey: (row: T) => Key;
  renderCard: (row: T) => ReactNode;
  layout: GridLayout;
}

type VirtualGridProps<T> = GridProps<T> & { cardSize: CardSize };

function gridCards<T>(
  rows: readonly T[],
  getKey: GridProps<T>["getKey"],
  renderCard: GridProps<T>["renderCard"],
) {
  return rows.map((row) => {
    const key = getKey(row);
    return (
      <div key={key} data-list-row={key} className="contents [&_a]:scroll-my-1">
        {renderCard(row)}
      </div>
    );
  });
}

export function CardGrid<T>({
  rows,
  getKey,
  renderCard,
  layout,
  minHeight,
}: GridProps<T> & { minHeight?: string }) {
  return (
    <div className={layout.className} style={{ minHeight }}>
      {gridCards(rows, getKey, renderCard)}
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
  useReturningGridRow((key) => {
    // 详情页改变窗口宽度后，旧的滚动位置可能已经对应其他卡片。
    const index = rows.findIndex((row) => String(getKey(row)) === key);
    if (index < 0) return;
    const row = Math.floor(index / columns);
    if (!virtualizer.getVirtualItems().some((item) => item.index === row))
      virtualizer.scrollToIndex(row, { align: "center" });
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
          {gridCards(gridRow(rows, row.index, columns), getKey, renderCard)}
        </div>
      ))}
    </div>
  );
}
