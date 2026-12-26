import type { Key, ReactNode } from "react";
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
  width?: string;
  render: (row: Row) => ReactNode;
};

export function DetailComparison<Row>({
  label,
  rows,
  getKey,
  identity,
  columns,
}: {
  label: string;
  rows: readonly Row[];
  getKey: (row: Row) => Key;
  identity: ComparisonColumn<Row>;
  columns: readonly ComparisonColumn<Row>[];
}) {
  const allColumns = [identity, ...columns];
  return (
    <Table aria-label={label} variant="comparison">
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
        {rows.map((row) => (
          <TableRow key={getKey(row)} data-anchor-context="">
            <TableHead scope="row">
              <div className="flex min-h-8 items-center gap-2 type-name">
                {identity.render(row)}
              </div>
            </TableHead>
            {columns.map((column, index) => {
              const value = column.render(row);
              return (
                <TableCell key={index} data-empty={value == null || undefined}>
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
        ))}
      </TableBody>
    </Table>
  );
}
