import type { TableRow } from "../types.ts";
import type { TableFieldSource } from "./domain-schema.ts";

export function fieldSource(row: TableRow, fields: number[]): TableFieldSource {
  return {
    kind: "table",
    file: "prepared/ed.obb",
    table: row.root,
    rowOffset: row.rowOffset,
    fields,
  };
}

export function uintSource(row: TableRow, field: number, value: number | null): TableFieldSource {
  const source = fieldSource(row, [field]);
  return value === null ? source : { ...source, rawUint: value };
}
