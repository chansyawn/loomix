import { m } from "@/paraglide/messages.js";
import type { ReactNode } from "react";
import { ArrowDownUpIcon, ChevronDownIcon, SearchIcon, SlidersHorizontalIcon } from "lucide-react";
import { Button } from "@/ui/components/button";
import { Skeleton } from "@/ui/components/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/ui/components/table";
import { ListPage } from "./page";
import type { ListTab } from "./page";
import type { ListToolbarProps } from "./toolbar";
import { ToolbarLayout } from "./toolbar-layout";
import { FilterSummary } from "./filter-summary";
import type { GridLayout } from "./grid-layout";
import type { ListColumnMetadata } from "./table-columns";

export function ListLoading<V extends string, S extends string>({
  title,
  tabs,
  view,
  grid,
  card,
  columns,
  selectedFilters,
  toolbar,
}: {
  title?: string;
  tabs?: ListTab<V>[];
  view?: V;
  grid: GridLayout;
  card: ReactNode;
  columns: readonly ListColumnMetadata[];
  selectedFilters: readonly (string | number)[];
  toolbar: ListToolbarProps<S>;
}) {
  return (
    <ListPage title={title ?? toolbar.title} tabs={tabs} view={view} loading>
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
              <SlidersHorizontalIcon data-icon="inline-start" />
              {m.filter()}
            </Button>
          )
        }
        sort={
          toolbar.sort && (
            <span className="flex h-8 items-center gap-1.5 rounded-2xl border border-transparent bg-input/50 px-3 text-sm whitespace-nowrap opacity-50">
              <ArrowDownUpIcon className="size-4" />
              {toolbar.sort.options[toolbar.sort.value]}
              <ChevronDownIcon className="size-4 text-muted-foreground" />
            </span>
          )
        }
      />
      <FilterSummary
        status={<Skeleton className="h-4 w-24" />}
        chips={[...(toolbar.query.trim() ? ["q"] : []), ...selectedFilters].map((_, index) => (
          <Skeleton key={index} aria-hidden="true" className="h-6 w-20 shrink-0" />
        ))}
      />
      <div aria-hidden="true">
        {toolbar.layout === "table" ? (
          <Table
            className="table-fixed"
            style={{ minWidth: columns.reduce((total, column) => total + column.width, 0) }}
          >
            <colgroup>
              {columns.map((column) => (
                <col key={column.id} style={{ width: column.width }} />
              ))}
            </colgroup>
            <TableHeader>
              <TableRow>
                {columns.map((column) => (
                  <TableHead key={column.id}>
                    {column.sortable ? (
                      <span className="inline-flex h-8 items-center">{column.header}</span>
                    ) : (
                      column.header
                    )}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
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
          </Table>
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
