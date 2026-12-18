import { useLayoutEffect, useRef, type ReactNode } from "react";
import { Table, TableHeader } from "@/ui/components/table";
import { tableScrollId } from "@/features/site-shell/page-scroll";

export const resultRowHeightRem = 4;
export const resultRowStyle = { height: `${resultRowHeightRem}rem` };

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
  const previousKey = useRef(resultKey);
  useLayoutEffect(() => {
    if (previousKey.current !== resultKey && container.current) container.current.scrollTop = 0;
    previousKey.current = resultKey;
  }, [resultKey]);
  const containerProps = {
    ref: container,
    className:
      "@container min-h-40 flex-1 scroll-pt-10 overflow-auto bg-background focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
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
      stickyFirstColumn
      className="table-fixed"
    >
      <colgroup>
        {columns.map(({ id, width }, index) => (
          <col key={id} style={{ width: index === 0 ? `min(${width}px, 48cqw)` : width }} />
        ))}
      </colgroup>
      <TableHeader className="sticky top-0 z-20">{header}</TableHeader>
      {children}
    </Table>
  );
}
