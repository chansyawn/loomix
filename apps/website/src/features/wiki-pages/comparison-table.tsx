import { Fragment, type Key, type ReactNode } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/ui/components/table";

type ComparisonColumn<Row> = {
  label: string;
  shortLabel?: string | null;
  paired?: boolean | ((row: Row) => boolean);
  width?: string;
  render: (row: Row) => ReactNode;
};

function isPaired<Row>({ paired }: ComparisonColumn<Row>, row: Row) {
  return (typeof paired === "function" ? paired(row) : paired) || undefined;
}

export function ComparisonTable<Row>({
  label,
  align,
  rows,
  getKey,
  identity,
  columns,
  details,
}: {
  label: string;
  align?: "top" | "baseline" | "middle";
  rows: readonly Row[];
  getKey: (row: Row) => Key;
  identity: ComparisonColumn<Row>;
  columns: readonly ComparisonColumn<Row>[];
  details?: (row: Row) => ReactNode;
}) {
  const allColumns = [identity, ...columns];
  return (
    <Table aria-label={label} variant="comparison" data-align={align}>
      <colgroup>
        {allColumns.map((column, index) => (
          <col key={index} style={{ width: column.width }} />
        ))}
      </colgroup>
      <TableHeader>
        <TableRow>
          {allColumns.map((column, index) => (
            <TableHead key={index} scope="col">
              {column.label}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => {
          const extra = details?.(row);
          return (
            <Fragment key={getKey(row)}>
              <TableRow data-anchor-context="">
                <TableHead scope="row" data-paired={isPaired(identity, row)}>
                  <div className="flex min-h-8 items-center gap-2 type-name">
                    {identity.render(row)}
                  </div>
                </TableHead>
                {columns.map((column, index) => {
                  const value = column.render(row);
                  return (
                    <TableCell
                      key={index}
                      data-paired={isPaired(column, row)}
                      data-empty={value == null || undefined}
                    >
                      {column.shortLabel !== null && (
                        <span data-slot="table-label" aria-hidden="true">
                          {column.shortLabel ?? column.label}
                        </span>
                      )}
                      <div data-slot="table-value" className="min-h-8 min-w-0 content-center">
                        {value ?? "—"}
                      </div>
                    </TableCell>
                  );
                })}
              </TableRow>
              {extra && (
                <TableRow data-details="">
                  <TableCell colSpan={allColumns.length}>{extra}</TableCell>
                </TableRow>
              )}
            </Fragment>
          );
        })}
      </TableBody>
    </Table>
  );
}
