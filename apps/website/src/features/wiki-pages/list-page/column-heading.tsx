import type { ReactNode, MouseEventHandler } from "react";
import { TableHead } from "@/ui/components/table";
import { SortLabel, sortTriggerClass } from "./sort-label";
import type { tableSortState } from "./sort";
import type { ListColumnMetadata } from "./table-columns";

export function ColumnHeading({
  column,
  sorting,
  onSort,
  children,
}: {
  column: ListColumnMetadata;
  sorting?: ReturnType<typeof tableSortState>;
  onSort?: MouseEventHandler<HTMLButtonElement>;
  children: ReactNode;
}) {
  const { numeric, id } = column;
  const sorted = sorting?.value.find((entry) => entry.id === id);
  const direction = sorted ? (sorted.desc ? "desc" : "asc") : undefined;
  return (
    <TableHead
      scope="col"
      className={numeric ? "text-right" : undefined}
      aria-sort={sorted ? (sorted.desc ? "descending" : "ascending") : undefined}
    >
      {sorting?.canSort(id) ? (
        <button type="button" disabled={!onSort} onClick={onSort} className={sortTriggerClass}>
          <SortLabel numeric={numeric} direction={direction}>
            {children}
          </SortLabel>
        </button>
      ) : (
        children
      )}
    </TableHead>
  );
}
