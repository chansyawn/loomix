import type { ReactNode } from "react";

export interface ListColumnMetadata {
  id: string;
  header: string;
  width: number;
  sortable?: boolean;
  skeleton?: ReactNode;
}

export interface ListColumn<T> extends ListColumnMetadata {
  value?: (record: T) => string | number | null | undefined;
  cell: (record: T) => ReactNode;
}

export function listColumnWidth(column: ListColumnMetadata, index: number) {
  return index === 0 ? 176 : column.width;
}

export function commonListColumns<T>(rows: readonly T[], columns: ListColumn<T>[]) {
  return columns.filter((column, index) => {
    if (index === 0) return true;
    let known = 0;
    for (const row of rows) {
      const value = column.value?.(row);
      if (value != null && (typeof value === "number" || value.trim() !== "")) known++;
      if (known * 2 > rows.length) return true;
    }
    return false;
  });
}

export function TextCell({ value }: { value: string | number | null | undefined }) {
  const label = value == null ? "" : String(value).replace(/\s+/g, " ").trim();
  return label ? (
    <span className="block truncate" title={label}>
      {label}
    </span>
  ) : (
    <span className="text-muted-foreground">未提供</span>
  );
}

export function textColumn<T>(
  id: string,
  header: string,
  width: number,
  value: NonNullable<ListColumn<T>["value"]>,
  options?: { sortable?: boolean; applies?: (record: T) => boolean },
): ListColumn<T> {
  const applies = (record: T) => options?.applies?.(record) !== false;
  return {
    id,
    header,
    width,
    value: (record) => (applies(record) ? value(record) : null),
    sortable: options?.sortable,
    cell: (record) => <TextCell value={applies(record) ? value(record) : "不适用"} />,
  };
}

export const tableLinkClassName =
  "truncate font-medium underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
