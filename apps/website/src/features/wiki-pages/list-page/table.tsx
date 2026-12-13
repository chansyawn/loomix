import {
  useTable,
  createColumnHelper,
  rowSortingFeature,
  tableFeatures,
  type SortingState,
  type OnChangeFn,
} from "@tanstack/react-table";
import { TableCell, TableHead, TableRow } from "@/ui/components/table";
import { ResultsTable } from "./results-table";
import { SortLabel, sortTriggerClass } from "./sort-label";
import type { ListColumn } from "./table-columns";
import { VirtualTableBody } from "./virtual-table-body";

const listTableFeatures = tableFeatures({ rowSortingFeature });

export function ListTable<T extends object>({
  resultKey,
  rows,
  columns: definitions,
  getRowId,
  label,
  sorting,
}: {
  resultKey: string;
  rows: T[];
  columns: ListColumn<T>[];
  getRowId: (record: T) => string;
  label: string;
  sorting?: {
    canSort: (id: string) => boolean;
    value: SortingState;
    onChange: OnChangeFn<SortingState>;
  };
}) {
  const helper = createColumnHelper<typeof listTableFeatures, T>();
  const columns = helper.columns(
    definitions.map((column) =>
      helper.accessor((record) => column.value?.(record), {
        id: column.id,
        header: column.header,
        enableSorting: sorting?.canSort(column.id) ?? false,
        cell: ({ row }) => column.cell(row.original),
      }),
    ),
  );
  const table = useTable({
    features: listTableFeatures,
    data: rows,
    columns,
    getRowId,
    defaultColumn: { enableSorting: false },
    manualSorting: true,
    enableMultiSort: false,
    sortDescFirst: false,
    state: { sorting: sorting?.value ?? [] },
    onSortingChange: sorting?.onChange,
  });

  return (
    <ResultsTable
      resultKey={resultKey}
      label={label}
      columns={definitions}
      rowCount={rows.length}
      header={table.getHeaderGroups().map((group) => (
        <TableRow key={group.id} aria-rowindex={1}>
          {group.headers.map((header) => {
            const sorted = sorting?.value.find((entry) => entry.id === header.column.id);
            const direction = sorted ? (sorted.desc ? "desc" : "asc") : undefined;
            const numeric = definitions[header.index]?.numeric;
            const title = <table.FlexRender header={header} />;
            return (
              <TableHead
                key={header.id}
                scope="col"
                className={numeric ? "text-right" : undefined}
                aria-sort={sorted ? (sorted.desc ? "descending" : "ascending") : undefined}
              >
                {header.column.getCanSort() ? (
                  <button
                    type="button"
                    className={sortTriggerClass}
                    onClick={header.column.getToggleSortingHandler()}
                  >
                    <SortLabel numeric={numeric} direction={direction}>
                      {title}
                    </SortLabel>
                  </button>
                ) : (
                  title
                )}
              </TableHead>
            );
          })}
        </TableRow>
      ))}
    >
      <VirtualTableBody
        key={resultKey}
        rows={table.getRowModel().rows}
        columnCount={definitions.length}
        estimate={64}
        rowClassName="h-16"
        renderCells={(row) =>
          row.getAllCells().map((cell, columnIndex) => (
            <TableCell
              key={cell.id}
              className={definitions[columnIndex]?.numeric ? "text-right" : undefined}
            >
              <table.FlexRender cell={cell} />
            </TableCell>
          ))
        }
      />
    </ResultsTable>
  );
}
