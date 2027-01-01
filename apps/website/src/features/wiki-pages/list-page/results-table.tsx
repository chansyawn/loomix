import { useEffectEvent, useLayoutEffect, useRef, type FocusEvent, type ReactNode } from "react";
import { ScriptOnce, useElementScrollRestoration } from "@tanstack/react-router";
import { Table, TableHeader } from "@/ui/components/table";
import { anchorScrollTop, pageScrollId } from "@/features/site-shell/page-scroll";
import type { ListSort } from "./sort";
import { initialTableScript, TableScrollControls } from "./table-scroll";
import { maxFirstColumnPercent } from "./table-geometry";
import { listColumnWidths, type ListColumnMetadata } from "./table-columns";
import { scrollViewport } from "./use-scroll-geometry";
import styles from "./table.module.css";

const revealCell = { block: "nearest", inline: "nearest" } as const;

function revealTableFocus({ currentTarget, target }: FocusEvent<HTMLDivElement>) {
  if (
    target !== currentTarget &&
    !target.closest("[data-scroll-edge]") &&
    target.matches(":focus-visible") &&
    currentTarget.contains(target)
  ) {
    const cell = target.closest("th:not(:first-child), td:not(:first-child)");
    (cell ?? target).scrollIntoView(revealCell);
  }
}

export function ResultsTable({
  columns,
  label,
  regionLabel = label,
  rowCount,
  resultKey,
  sort,
  header,
  children,
}: {
  columns: readonly (Pick<ListColumnMetadata, "id" | "width"> & { className?: string })[];
  label?: string;
  regionLabel?: string;
  rowCount?: number;
  resultKey?: string;
  sort?: ListSort;
  header: ReactNode;
  children: ReactNode;
}) {
  const container = useRef<HTMLDivElement>(null);
  const previousKey = useRef(resultKey);
  const restored = useElementScrollRestoration({ id: pageScrollId });
  const hasSavedPosition = useEffectEvent(() => restored !== undefined);
  const widths = listColumnWidths();
  const sizes = columns.map(({ id, width }) => ({
    id,
    width: typeof width === "number" ? width : widths[width],
    grow: width === "long",
  }));
  const firstWidth = `min(${sizes[0]?.width ?? 0}px, ${maxFirstColumnPercent}cqw)`;
  const available = `100cqw - ${firstWidth}`;
  const totalWidth = sizes.reduce((sum, column) => sum + column.width, 0);
  const flexibleColumns = sizes.filter((column) => column.grow).length;
  useLayoutEffect(() => {
    const element = container.current;
    const viewport = scrollViewport(element);
    if (previousKey.current !== resultKey && element && viewport) {
      viewport.scrollTop = Math.min(viewport.scrollTop, anchorScrollTop(viewport, element));
    }
    previousKey.current = resultKey;
  }, [resultKey]);
  useLayoutEffect(() => {
    if (!sort || sort === "original" || hasSavedPosition()) return;
    const cell = container.current?.querySelector("thead th[aria-sort]:not(:first-child)");
    if (!cell) return;
    // 等路由完成滚动重置和列宽测量。筛选和手动翻列不改变排序，保留当前阅读位置。
    const frame = requestAnimationFrame(() => cell.scrollIntoView(revealCell));
    return () => cancelAnimationFrame(frame);
  }, [sort]);
  return (
    <div
      ref={container}
      suppressHydrationWarning
      onFocus={revealTableFocus}
      className={`${styles.region} focus-visible:before:control-focus-inset`}
      role="region"
      aria-label={regionLabel}
      tabIndex={label ? 0 : undefined}
    >
      <TableScrollControls columns={sizes} />
      <Table
        containerProps={{ className: "overflow-visible" }}
        className="w-[100cqw] table-fixed"
        aria-label={label}
        aria-rowcount={rowCount === undefined ? undefined : rowCount + 1}
      >
        <colgroup>
          {sizes.map(({ id, width, grow }, index) => {
            if (index === 0) return <col key={id} style={{ width: firstWidth }} />;
            const limit =
              index === columns.length - 1 ? available : `${available} - var(--table-edge)`;
            const preferred = grow
              ? `max(${width}px, ${width}px + (100cqw - ${totalWidth}px) / ${flexibleColumns})`
              : `${width}px`;
            const fallback = `min(${preferred}, ${limit})`;
            return (
              <col
                key={id}
                className={columns[index].className}
                style={{ width: `var(--table-col-${index}, ${fallback})` }}
              />
            );
          })}
        </colgroup>
        <TableHeader className="sticky top-0 z-20">{header}</TableHeader>
        {children}
      </Table>
      {import.meta.env.SSR && sizes.length > 2 && (
        <ScriptOnce>{initialTableScript(sizes)}</ScriptOnce>
      )}
    </div>
  );
}
