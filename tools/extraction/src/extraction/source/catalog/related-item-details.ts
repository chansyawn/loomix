import { profile } from "../../../profile.ts";
import type { EvidenceSource } from "../../evidence/domain-schema.ts";
import { fieldSource, uintSource } from "../../evidence/table.ts";
import type { SourceProof } from "../../model.ts";
import type { TableRow } from "../../types.ts";
import type { Tables } from "../decode/tables.ts";
import { localizedSources } from "./collection/evidence.ts";
import { plainText } from "./model.ts";

export function readItemDescription(
  tables: Tables,
  id: number,
  rows: readonly TableRow[],
  ruleId: string,
): { description: string | null; proof: SourceProof } {
  const details = rows.map((row) => {
    const field = profile.fields.ui.description;
    const key = tables.uint(row, field);
    const entry = key ? tables.textmap[key] : undefined;
    const value = plainText(entry?.nameZh);
    const sources: EvidenceSource[] = [uintSource(row, field, key)];
    if (entry)
      sources.push(fieldSource({ root: profile.roots.textmap, rowOffset: entry.rowOffset }, [1]));
    else if (key)
      sources.push({ kind: "tableScan", file: "prepared/ed.obb", table: profile.roots.textmap });
    return { value, status: value ? "confirmed" : key ? "unresolved" : "absent", sources } as const;
  });
  const description = details[0]?.value ?? null;
  const status = details[0]?.status ?? "absent";
  if (details.some((detail) => detail.value !== description || detail.status !== status))
    throw new Error(`Conflicting item details ${id}`);
  return {
    description,
    proof: {
      owner: "item",
      id,
      field: "description",
      status,
      sources: details.length
        ? details.flatMap((detail) => detail.sources)
        : [{ kind: "tableScan", file: "prepared/ed.obb", table: profile.roots.ui }],
      ruleId,
      reasonCode:
        status === "confirmed"
          ? null
          : status === "absent"
            ? "item_detail_not_configured"
            : "item_detail_text_unresolved",
    },
  };
}

export function readRelatedItemDetails(
  tables: Tables,
  id: number,
  item: TableRow,
  displayRows: readonly TableRow[],
  proofs: SourceProof[],
  ruleId: string,
) {
  const name = plainText(tables.text(item, profile.fields.items.name));
  if (!name) throw new Error(`Missing item name ${id}`);
  const { description, proof } = readItemDescription(tables, id, displayRows, ruleId);
  const qualityField = profile.fields.ui.quality;
  const qualities = new Set(displayRows.map((row) => tables.uint(row, qualityField, 0)));
  if (qualities.size > 1) throw new Error(`Conflicting item quality ${id}`);
  const quality = [...qualities][0] ?? null;
  proofs.push(
    proof,
    {
      owner: "item",
      id,
      field: "name",
      status: "confirmed",
      sources: localizedSources(tables, item, [0, profile.fields.items.name]).map(
        ({ file, table, rowOffset, fields }) => ({ kind: "table", file, table, rowOffset, fields }),
      ),
      ruleId,
      reasonCode: null,
    },
    {
      owner: "item",
      id,
      field: "quality",
      status: quality === null ? "absent" : "confirmed",
      sources: displayRows.length
        ? displayRows.map((row) => fieldSource(row, [0, qualityField]))
        : [{ kind: "tableScan", file: "prepared/ed.obb", table: profile.roots.ui }],
      ruleId,
      reasonCode: quality === null ? "configuration_missing" : null,
    },
  );
  return { id, name, description, quality };
}
