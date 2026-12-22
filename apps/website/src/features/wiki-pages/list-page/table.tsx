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
  const fields = definitions.flatMap((column) =>
    column.companion ? [column, column.companion] : [column],
  );
  const columns = helper.columns(
    fields.map((field) =>
      helper.accessor((record) => field.value?.(record), {
        id: field.id,
        enableSorting: sorting?.canSort(field.id) ?? false,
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
      header={
        <TableRow aria-rowindex={1}>
          {definitions.map((column) => (
            <ColumnHeading
              key={column.id}
              column={column}
              sorting={sorting}
              getSortHandler={(id) => table.getColumn(id)?.getToggleSortingHandler()}
            />
          ))}
        </TableRow>
      }
    >
      <VirtualTableBody
        key={resultKey}
        rows={table.getRowModel().rows}
        columnCount={definitions.length}
        renderCells={(row) =>
          definitions.map((column) => (
            <TableCell key={column.id} className={column.numeric ? "text-right" : undefined}>
              {column.cell(row.original)}
            </TableCell>
          ))
        }
      />
    </ResultsTable>
  );
}
