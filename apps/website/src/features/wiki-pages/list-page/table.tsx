import {
  useTable,
  createColumnHelper,
  rowSortingFeature,
  tableFeatures,
  type SortingState,
  type OnChangeFn,
} from "@tanstack/react-table";
import { TableCell, TableRow } from "@/ui/components/table";
import { ResultsTable } from "./results-table";
import { ColumnHeading } from "./column-heading";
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
          {group.headers.map((header) => (
            <ColumnHeading
              key={header.id}
              column={definitions[header.index]}
              sorting={sorting}
              onSort={header.column.getToggleSortingHandler()}
            >
              <table.FlexRender header={header} />
            </ColumnHeading>
          ))}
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
