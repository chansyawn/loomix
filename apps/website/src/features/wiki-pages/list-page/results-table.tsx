import { useLayoutEffect, useRef, type FocusEvent, type ReactNode } from "react";
import { Table, TableHeader } from "@/ui/components/table";
import { tableScrollId } from "@/features/site-shell/page-scroll";
import { useTableViewport } from "./table-scroll";

function revealTableFocus({ currentTarget, target }: FocusEvent<HTMLDivElement>) {
  if (!target.matches(":focus-visible") || !currentTarget.contains(target)) return;
  if (target.closest("td:not(:first-child), th:not(:first-child)")) {
    target.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
}

export function ResultsTable({
  columns,
  label,
  regionLabel = label,
  rowCount,
  resultKey,
  header,
  children,
}: {
  columns: readonly { id: string; width: number }[];
  label?: string;
  regionLabel?: string;
  rowCount?: number;
  resultKey?: string;
  header: ReactNode;
  children: ReactNode;
}) {
  const container = useRef<HTMLDivElement>(null);
  const setViewport = useTableViewport();
  const previousKey = useRef(resultKey);
  const firstWidth = `min(${columns[0]?.width ?? 0}px, 48cqw)`;
  useLayoutEffect(() => {
    if (!label || !setViewport) return;
    setViewport(container.current);
    return () => setViewport(null);
  }, [label, setViewport]);
  useLayoutEffect(() => {
    if (previousKey.current !== resultKey && container.current) container.current.scrollTop = 0;
    previousKey.current = resultKey;
  }, [resultKey]);
  const containerProps = {
    ref: container,
    onFocus: revealTableFocus,
    className:
      "@container min-h-40 flex-1 scroll-pt-10 scroll-pe-5 overflow-auto scrollbar-gutter-stable focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring data-scroll-right:mask-r-from-[calc(100%-1.25rem)]",
    "data-scroll-restoration-id": tableScrollId,
    role: "region",
    "aria-label": regionLabel,
    tabIndex: label ? 0 : undefined,
  };
  return (
    <Table
      containerProps={containerProps}
      aria-label={label}
      aria-rowcount={rowCount === undefined ? undefined : rowCount + 1}
      variant="results"
    >
      <colgroup>
        {columns.map(({ id, width }, index) => (
          <col
            key={id}
            style={{ width: index === 0 ? firstWidth : `min(${width}px, 100cqw - ${firstWidth})` }}
          />
        ))}
      </colgroup>
      <TableHeader className="sticky top-0 z-20">{header}</TableHeader>
      {children}
    </Table>
  );
}
