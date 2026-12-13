import { m } from "@/paraglide/messages.js";
import type { ReactNode } from "react";
import { SearchIcon } from "lucide-react";
import { Button } from "@/ui/components/button";
import { Skeleton } from "@/ui/components/skeleton";
import { TableBody, TableCell, TableHead, TableRow } from "@/ui/components/table";
import { ResultsTable } from "./results-table";
import { ListPage } from "./page";
import type { PageTab } from "../page-tabs";
import type { ListToolbarProps } from "./toolbar";
import { SortControl } from "./sort-control";
import { ToolbarLayout } from "./toolbar-layout";
import { FilterSummary } from "./filter-summary";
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
  return (
    <ListPage
      layout={toolbar.layout ?? "table"}
      title={title ?? toolbar.title}
      tabs={tabs?.map((tab) => ({ ...tab, count: tab.count ?? null }))}
      view={view}
      loading
    >
      {tabPlaceholder && <Skeleton className="h-8 w-full max-w-lg shrink-0" />}
      <ToolbarLayout
        title={toolbar.title}
        layout={toolbar.layout}
        disabled
        search={
          <div className="flex h-8 items-center gap-2 rounded-2xl bg-input/50 px-3 text-sm text-muted-foreground">
            <SearchIcon className="size-4 shrink-0" />
            <span className="truncate">{toolbar.query || toolbar.placeholder}</span>
          </div>
        }
        filters={
          toolbar.filters ?? (
            <Button variant="secondary" disabled>
              {m.filter()}
            </Button>
          )
        }
        sort={
          toolbar.sort && (
            <SortControl
              {...toolbar.sort}
              disabled
              label={m.list_sort_aria({ title: toolbar.title })}
            />
          )
        }
      />
      <FilterSummary
        status={<Skeleton className="h-4 w-24" />}
        chips={selectedFilters.map((_, index) => (
          <Skeleton key={index} aria-hidden="true" className="h-6 w-20 shrink-0" />
        ))}
      />
      <div aria-hidden="true" className="contents">
        {toolbar.layout !== "grid" || !grid ? (
          <ResultsTable
            columns={columns}
            header={
              <TableRow>
                {columns.map((column) => (
                  <TableHead key={column.id} className={column.numeric ? "text-right" : undefined}>
                    {column.header}
                  </TableHead>
                ))}
              </TableRow>
            }
          >
            <TableBody>
              {Array.from({ length: 12 }, (_, index) => (
                <TableRow key={index} className="h-16">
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
