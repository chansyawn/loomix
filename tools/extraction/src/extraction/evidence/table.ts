import assert from "node:assert/strict";
import { profile } from "../../profile.ts";
import type { Tables } from "../source/decode/tables.ts";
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

export function textSource(tables: Tables, key: number, excerpt: string): TableFieldSource {
  const entry = tables.textmap[key];
  assert.ok(entry?.nameZh?.includes(excerpt), `Unrecognized client text ${key}`);
  return fieldSource({ root: profile.roots.textmap, rowOffset: entry.rowOffset }, [1]);
}
