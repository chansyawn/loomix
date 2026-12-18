import type { ReactNode } from "react";

export interface ListColumnMetadata {
  id: string;
  header: string;
  width: number;
  numeric?: boolean;
  skeleton?: ReactNode;
}

export interface ListColumn<T> extends ListColumnMetadata {
  value?: (record: T) => string | number | null;
  cell: (record: T) => ReactNode;
}

export function TextCell({ value }: { value: string | number | null | undefined }) {
  if (value == null || value === "") return <span className="text-muted-foreground">—</span>;
  if (typeof value === "number") return <span className="tabular-nums">{value}</span>;
  return (
    <span
      className="line-clamp-2 text-sm/5 wrap-anywhere hyphens-auto whitespace-normal tabular-nums"
      title={value}
    >
      {value}
    </span>
  );
}

export function textColumn<T>(
  id: string,
  header: string,
  width: number,
  value: (record: T) => string | number | null | undefined,
): ListColumn<T> {
  return { id, header, width, cell: (record) => <TextCell value={value(record)} /> };
}

export function numericColumn<T>(...args: Parameters<typeof textColumn<T>>): ListColumn<T> {
  return { ...textColumn(...args), numeric: true };
}
