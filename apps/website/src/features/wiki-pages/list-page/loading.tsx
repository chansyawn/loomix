import type { ReactNode } from "react";
import { Skeleton } from "@/ui/components/skeleton";
import { TableBody, TableCell, TableRow } from "@/ui/components/table";
import { ColumnHeading } from "./column-heading";
import { tableSortState } from "./sort";
import { ResultsTable } from "./results-table";
import { ListPage } from "./page";
import type { PageTab } from "../page-tabs";
import { ListToolbar, type ListToolbarProps } from "./toolbar";
import type { GridLayout } from "./grid-layout";
import { numericCellClass, type ListColumnMetadata } from "./table-columns";

export function ResultsTableSkeleton({
  columns,
  sort,
}: {
  columns: readonly ListColumnMetadata[];
  sort?: ListToolbarProps["sort"];
}) {
  const sorting = sort && tableSortState(sort.value, sort.options);
  return (
    <ResultsTable
      columns={columns}
      header={
        <TableRow>
          {columns.map((column) => (
            <ColumnHeading key={column.id} column={column} sorting={sorting} />
          ))}
        </TableRow>
      }
    >
      <TableBody>
        {Array.from({ length: 12 }, (_, index) => (
          <TableRow key={index}>
            {columns.map((column) => (
              <TableCell key={column.id} className={column.numeric ? numericCellClass : undefined}>
                {column.skeleton ?? (
                  <Skeleton className={column.numeric ? "ms-auto h-4 w-1/3" : "h-4 w-2/3"} />
                )}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </ResultsTable>
  );
}

export function ListLoading<V extends string>({
  tabPlaceholder,
  title,
  tabs,
  view,
  grid,
  card,
  columns,
  selectedFilters,
  toolbar,
}: {
  tabPlaceholder?: boolean;
  title?: string;
  tabs?: PageTab<V>[];
  view?: V;
  grid?: GridLayout;
  card?: ReactNode;
  columns: readonly ListColumnMetadata[];
  selectedFilters: readonly (string | number)[];
  toolbar: ListToolbarProps;
}) {
  return (
    <ListPage
      layout={toolbar.layout ?? "table"}
      title={title ?? toolbar.title}
      tabs={tabs}
      tabPlaceholder={tabPlaceholder}
      view={view}
      loading
    >
      <ListToolbar {...toolbar} summary={{ total: null, selectedCount: selectedFilters.length }} />
      <div aria-hidden="true" className="contents">
        {toolbar.layout !== "grid" || !grid ? (
          <ResultsTableSkeleton columns={columns} sort={toolbar.sort} />
        ) : (
          <div className={grid.className}>
            {Array.from({ length: 12 }, (_, index) => (
              <div key={index} className="min-w-0 [&>div]:h-full">
                {card}
              </div>
            ))}
          </div>
        )}
      </div>
    </ListPage>
  );
}
