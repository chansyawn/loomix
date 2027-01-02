import { Fragment, useCallback, useLayoutEffect, useState, type ReactNode } from "react";
import { useElementScrollRestoration } from "@tanstack/react-router";
import { defaultRangeExtractor, useVirtualizer, type Range } from "@tanstack/react-virtual";
import { TableBody, TableRow } from "@/ui/components/table";
import { pageScrollId } from "@/features/site-shell/page-scroll";
import { useScrollGeometry } from "./use-scroll-geometry";

export function VirtualTableBody<T>({
  rows,
  getKey,
  restoreLinks = true,
  renderCells,
  viewport,
}: {
  rows: readonly T[];
  getKey: (row: T) => string | number;
  restoreLinks?: boolean;
  renderCells: (row: T) => ReactNode;
  viewport?: (element: HTMLTableSectionElement) => HTMLDivElement | null;
}) {
  "use no memo";
  const { container, geometry } = useScrollGeometry<HTMLTableSectionElement>(viewport);
  const estimate = geometry?.rowHeight ?? 0;
  const restore = useElementScrollRestoration({
    id: geometry?.scrollElement.dataset.scrollRestorationId ?? pageScrollId,
  });
  const virtual = rows.length > 50;
  const scrollMargin = geometry?.scrollMargin ?? 0;
  const getItemKey = useCallback((index: number) => getKey(rows[index]!), [rows, getKey]);
  const [focus, setFocus] = useState<number>();
  // 滚轮可以把焦点移出可见区域，仍保留该行及相邻的 Tab 目标。
  const rangeExtractor = useCallback(
    (range: Range) => {
      const visible = defaultRangeExtractor(range);
      if (focus === undefined || focus >= range.count) return visible;
      const first = Math.max(0, focus - 1);
      const last = Math.min(range.count - 1, focus + 1);
      if (first >= visible[0]! && last <= visible.at(-1)!) return visible;
      const indices = new Set(visible);
      for (let i = first; i <= last; i++) indices.add(i);
      return [...indices].sort((a, b) => a - b);
    },
    [focus],
  );
  const virtualizer = useVirtualizer<HTMLDivElement, HTMLTableRowElement>({
    count: rows.length,
    getScrollElement: () => geometry?.scrollElement ?? null,
    estimateSize: () => estimate,
    getItemKey,
    rangeExtractor,
    scrollMargin,
    initialOffset:
      (viewport ? undefined : restore?.scrollY) ?? geometry?.scrollElement.scrollTop ?? 0,
    overscan: 6,
    enabled: virtual && geometry !== null,
  });
  useLayoutEffect(() => {
    if (virtual) virtualizer.measure();
  }, [virtualizer, virtual, estimate, geometry?.width]);
  const items = virtualizer.getVirtualItems();
  const last = items.at(-1);
  const initial = virtual ? Math.min(20, rows.length) : rows.length;
  const below = last
    ? virtualizer.getTotalSize() - (last.end - scrollMargin)
    : rows.length > initial
      ? `calc(var(--virtual-row-rem) * ${rows.length - initial}rem)`
      : 0;
  function render(index: number, above: number) {
    const row = rows[index]!;
    const key = getKey(row);
    return (
      <Fragment key={key}>
        <Spacer height={above} />
        <TableRow
          data-list-row={restoreLinks ? key : undefined}
          data-index={index}
          aria-rowindex={index + 2}
          ref={last ? virtualizer.measureElement : undefined}
        >
          {renderCells(row)}
        </TableRow>
      </Fragment>
    );
  }
  return (
    <TableBody
      ref={container}
      onFocusCapture={(event) => {
        const index = event.target.closest<HTMLElement>("[data-index]")?.dataset.index;
        if (virtual && index !== undefined) setFocus(Number(index));
      }}
      onBlurCapture={(event) => {
        if (
          !(event.relatedTarget instanceof Node) ||
          !event.currentTarget.contains(event.relatedTarget)
        )
          setFocus(undefined);
      }}
    >
      {last
        ? items.map((item, i) =>
            render(item.index, item.start - (items[i - 1]?.end ?? scrollMargin)),
          )
        : Array.from({ length: initial }, (_, i) => render(i, 0))}
      <Spacer height={below} />
    </TableBody>
  );
}

// 占位只需撑高一格。跨越隐藏列会让浏览器创建额外的空列。
function Spacer({ height }: { height: number | string }) {
  if (typeof height === "number" && height <= 0) return null;
  return (
    <tr aria-hidden="true">
      <td className="border-0 p-0" style={{ height }} />
    </tr>
  );
}
