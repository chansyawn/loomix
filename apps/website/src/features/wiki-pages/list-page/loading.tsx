import type { ReactNode } from "react";
import { Skeleton } from "@/ui/components/skeleton";
import { TableBody, TableCell, TableRow } from "@/ui/components/table";
import { ColumnHeading } from "./column-heading";
import { tableSortState } from "./sort";
import { ResultsTable, resultRowStyle } from "./results-table";
import { ListPage } from "./page";
import type { PageTab } from "../page-tabs";
import { ListToolbar, type ListToolbarProps } from "./toolbar";
import type { GridLayout } from "./grid-layout";
import type { ListColumnMetadata } from "./table-columns";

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
  const sorting = toolbar.sort && tableSortState(toolbar.sort.value, toolbar.sort.options);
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
          <ResultsTable
            columns={columns}
            header={
              <TableRow>
                {columns.map((column) => (
                  <ColumnHeading key={column.id} column={column} sorting={sorting}>
                    {column.header}
                  </ColumnHeading>
                ))}
              </TableRow>
            }
          >
            <TableBody>
              {Array.from({ length: 12 }, (_, index) => (
                <TableRow key={index} style={resultRowStyle}>
                  {columns.map((column) => (
                    <TableCell key={column.id}>
                      {column.skeleton ?? <Skeleton className="h-4 w-2/3" />}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </ResultsTable>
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
