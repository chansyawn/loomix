import type { ReactNode } from "react";
import { m } from "@/paraglide/messages.js";
import { OverflowList } from "@/ui/components/overflow-list";
import { OverflowText } from "@/ui/components/overflow-text";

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
    <span className="text-sm/5 tabular-nums">
      <OverflowText>{value}</OverflowText>
    </span>
  );
}

export function TextListCell({ label, values }: { label: string; values: readonly string[] }) {
  if (!values.length) return <MissingCell />;
  return (
    <OverflowList
      label={label}
      items={values}
      layout="wrap"
      getKey={(_, index) => index}
      renderItem={(value, mode) =>
        mode === "expanded" ? (
          value
        ) : (
          <OverflowText lines={mode === "preview" ? 1 : 2}>{value}</OverflowText>
        )
      }
    />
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
