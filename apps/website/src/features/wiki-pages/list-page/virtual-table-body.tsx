import { useLayoutEffect, type ReactNode } from "react";
import { useElementScrollRestoration } from "@tanstack/react-router";
import { useVirtualizer } from "@tanstack/react-virtual";
import { TableBody, TableRow } from "@/ui/components/table";
import { pageScrollId } from "@/features/site-shell/page-scroll";
import { useScrollGeometry } from "./use-scroll-geometry";

export function VirtualTableBody<T extends { id: string | number }>({
  rows,
  columnCount,
  renderCells,
}: {
  rows: readonly T[];
  columnCount: number;
  renderCells: (row: T) => ReactNode;
}) {
  "use no memo";
  const { container, geometry } = useScrollGeometry<HTMLTableSectionElement>();
  const estimate = geometry?.rowHeight ?? 0;
  const restore = useElementScrollRestoration({
    id: geometry?.scrollElement.dataset.scrollRestorationId ?? pageScrollId,
  });
  const virtual = rows.length > 50;
  const scrollMargin = geometry?.scrollMargin ?? 0;
  const virtualizer = useVirtualizer<HTMLDivElement, HTMLTableRowElement>({
    count: rows.length,
    getScrollElement: () => geometry?.scrollElement ?? null,
    estimateSize: () => estimate,
    getItemKey: (index) => rows[index]!.id,
    scrollMargin,
    initialOffset: restore?.scrollY ?? geometry?.scrollElement.scrollTop ?? 0,
    overscan: 6,
    enabled: virtual && geometry !== null,
  });
  useLayoutEffect(() => {
    if (virtual) virtualizer.measure();
  }, [virtualizer, virtual, estimate, geometry?.width]);
  const items = virtualizer.getVirtualItems();
  const first = items[0];
  const last = items.at(-1);
  const start = first?.index ?? 0;
  const end = last ? last.index + 1 : virtual ? Math.min(20, rows.length) : rows.length;
  const above = first ? first.start - scrollMargin : 0;
  const below = last
    ? virtualizer.getTotalSize() - (last.end - scrollMargin)
    : rows.length > end
      ? `calc(var(--virtual-row-rem) * ${rows.length - end}rem)`
      : 0;
  return (
    <TableBody ref={container}>
      <Spacer height={above} columns={columnCount} />
      {rows.slice(start, end).map((row, offset) => (
        <TableRow
          key={row.id}
          data-list-row={row.id}
          data-index={start + offset}
          aria-rowindex={start + offset + 2}
          ref={first ? virtualizer.measureElement : undefined}
        >
          {renderCells(row)}
        </TableRow>
      ))}
      <Spacer height={below} columns={columnCount} />
    </TableBody>
  );
}

function Spacer({ height, columns }: { height: number | string; columns: number }) {
  if (typeof height === "number" && height <= 0) return null;
  return (
    <tr aria-hidden="true">
      <td colSpan={columns} className="border-0 p-0" style={{ height }} />
    </tr>
  );
}
