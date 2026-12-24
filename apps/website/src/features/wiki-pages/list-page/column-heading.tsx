import type { MouseEventHandler } from "react";
import { m } from "@/paraglide/messages.js";
import { TableHead } from "@/ui/components/table";
import { SortLabel, sortTriggerClass } from "./sort-label";
import type { tableSortState } from "./sort";
import { numericCellClass, type ListColumnMetadata } from "./table-columns";

export function ColumnHeading({
  column,
  sorting,
  getSortHandler,
}: {
  column: ListColumnMetadata;
  sorting?: ReturnType<typeof tableSortState>;
  getSortHandler?: (id: string) => MouseEventHandler<HTMLButtonElement> | undefined;
}) {
  const { numeric, companion } = column;
  const sorted = sorting?.value.find(({ id }) => id === column.id || id === companion?.id);
  const lastSortable = companion && sorting?.sortLabel(companion.id) ? companion.id : column.id;
  const iconSlot = sorted?.id ?? (numeric ? column.id : lastSortable);
  function heading({ id, header }: Pick<ListColumnMetadata, "id" | "header">) {
    const sortLabel = sorting?.sortLabel(id);
    if (!sortLabel) return <span>{header}</span>;
    const direction = sorted?.id === id ? (sorted.desc ? "desc" : "asc") : undefined;
    const onSort = getSortHandler?.(id);
    const label = m.list_sort_aria({ title: companion?.group ? sortLabel : header });
    return (
      <button
        type="button"
        aria-label={label}
        title={label}
        aria-description={direction && (direction === "asc" ? m.ascending() : m.descending())}
        disabled={!onSort}
        onClick={onSort}
        className={sortTriggerClass}
      >
        <SortLabel numeric={numeric} direction={direction} reserveIcon={id === iconSlot}>
          {header}
        </SortLabel>
      </button>
    );
  }

  return (
    <TableHead
      scope="col"
      className={numeric ? numericCellClass : undefined}
      aria-sort={sorted ? (sorted.desc ? "descending" : "ascending") : undefined}
    >
      {companion ? (
        <>
          {companion.group && <span className="me-1">{companion.group}</span>}
          <span data-heading-fields="" className="inline-flex max-w-full items-center gap-1">
            {heading(column)}
            <span aria-hidden="true">{companion.separator}</span>
            {heading(companion)}
          </span>
        </>
      ) : (
        heading(column)
      )}
    </TableHead>
  );
}
