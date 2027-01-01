import type { ReactNode } from "react";
import { m } from "@/paraglide/messages.js";
import { OverflowList } from "@/ui/components/overflow-list";
import { OverflowText } from "@/ui/components/overflow-text";

interface ColumnField<T> {
  id: string;
  header: string;
  value?: (record: T) => string | number | null | undefined;
}

export interface ListColumnMetadata<T = never> extends ColumnField<T> {
  companion?: ColumnField<T> & { separator: "·" | "/"; group?: string };
  width: ListColumnWidth | number;
  numeric?: boolean;
  skeleton?: ReactNode;
}

export interface ListColumn<T> extends ListColumnMetadata<T> {
  width: ListColumnWidth;
  cell: (record: T) => ReactNode;
}

export const numericCellClass = "text-right @sm:not-last:pe-6";

export type ListColumnWidth = keyof ReturnType<typeof listColumnWidths>;

export function listColumnWidths() {
  const compact = [m.name(), m.rarity(), m.category(), m.belongs_to_series()].every(
    (heading) => heading.length <= 4,
  );
  return compact
    ? { name: 184, short: 80, attribute: 120, relation: 160, long: 280 }
    : { name: 240, short: 120, attribute: 160, relation: 224, long: 360 };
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
    <span className="type-body tabular-nums">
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
  width: ListColumnWidth,
  value: (record: T) => string | number | null | undefined,
): ListColumn<T> {
  return { id, header, width, value, cell: (record) => <TextCell value={value(record)} /> };
}

export function numericColumn<T>(...args: Parameters<typeof textColumn<T>>): ListColumn<T> {
  return { ...textColumn(...args), numeric: true };
}

export function textListColumn<T>(
  id: string,
  header: string,
  width: ListColumnWidth,
  values: (record: T) => readonly (string | { label: string })[] | null | undefined,
): ListColumn<T> {
  return {
    id,
    header,
    width,
    cell: (record) => (
      <TextListCell
        label={header}
        values={(values(record) ?? []).map((item) =>
          typeof item === "string" ? item : item.label,
        )}
      />
    ),
  };
}
