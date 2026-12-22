import type { MouseEventHandler } from "react";
import { m } from "@/paraglide/messages.js";
import { TableHead } from "@/ui/components/table";
import { SortLabel, sortTriggerClass } from "./sort-label";
import type { tableSortState } from "./sort";
import type { ListColumnMetadata } from "./table-columns";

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
  function heading({ id, header }: Pick<ListColumnMetadata, "id" | "header">) {
    if (!sorting?.canSort(id)) return <span>{header}</span>;
    const direction = sorted?.id === id ? (sorted.desc ? "desc" : "asc") : undefined;
    const onSort = getSortHandler?.(id);
    const label = m.list_sort_aria({ title: header });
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
        <SortLabel numeric={numeric} direction={direction}>
          {header}
        </SortLabel>
      </button>
    );
  }

  return (
    <TableHead
      scope="col"
      className={numeric ? "text-right" : undefined}
      aria-sort={sorted ? (sorted.desc ? "descending" : "ascending") : undefined}
    >
      {companion ? (
        <span data-heading-fields="" className="inline-flex max-w-full items-center gap-1">
          {heading(column)}
          <span aria-hidden="true">{companion.separator}</span>
          {heading(companion)}
        </span>
      ) : (
        heading(column)
      )}
    </TableHead>
  );
}
