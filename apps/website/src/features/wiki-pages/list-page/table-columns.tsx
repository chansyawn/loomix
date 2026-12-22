import type { ReactNode } from "react";
import { m } from "@/paraglide/messages.js";

interface ColumnField<T> {
  id: string;
  header: string;
  value?: (record: T) => string | number | null;
}

export interface ListColumnMetadata<T = never> extends ColumnField<T> {
  companion?: ColumnField<T> & { separator: "·" | "/" };
  width: number;
  numeric?: boolean;
  skeleton?: ReactNode;
}

export interface ListColumn<T> extends ListColumnMetadata<T> {
  cell: (record: T) => ReactNode;
}

export function MissingCell({ label = m.missing() }: { label?: string }) {
  return (
    <span className="text-muted-foreground" title={label}>
      <span aria-hidden="true">—</span>
      <span className="sr-only">{label}</span>
    </span>
  );
}

export function TextCell({ value }: { value: string | number | null | undefined }) {
  if (value == null || value === "") return <MissingCell />;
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
