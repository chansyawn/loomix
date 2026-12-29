import type { AcquisitionHint } from "@loomix/schema/catalog";
import type { FieldProvenance, TableFieldSource } from "../evidence/domain-schema.ts";
import type { AcquisitionHints } from "../source/catalog/acquisition-hints.ts";
import type { CollectionSource } from "../source/catalog/collection/evidence.ts";
import { profile } from "../../profile.ts";

function tableSource({ file, table, rowOffset, fields }: CollectionSource): TableFieldSource {
  return { kind: "table", file, table, rowOffset, fields };
}

export function acquisitionHintIndex({ displayRows, hintRows }: AcquisitionHints) {
  const displays = new Map<number, AcquisitionHints["displayRows"]>();
  for (const row of displayRows) {
    const rows = displays.get(row.id) ?? [];
    rows.push(row);
    displays.set(row.id, rows);
  }
  const definitions = new Map<number, AcquisitionHints["hintRows"][number]>();
  for (const hint of hintRows) {
    if (definitions.has(hint.sourceId))
      throw new Error(`Duplicate acquisition hint ${hint.sourceId}`);
    definitions.set(hint.sourceId, hint);
  }
  return (entity: FieldProvenance["entity"]) => {
    const id = Number(entity.id);
    const rows = displays.get(id) ?? [];
    const sources: FieldProvenance["sources"] = [];
    const usedDefinitions = new Set<number>();
    let expected: AcquisitionHint[] | undefined;
    for (const row of rows) {
      sources.push(tableSource(row.source));
      const sequence: AcquisitionHint[] = [];
      for (const sourceId of new Set(row.sourceIds)) {
        if (sourceId === 0) continue;
        const hint = definitions.get(sourceId);
        if (!hint)
          throw new Error(
            `Unknown acquisition hint ${sourceId} for ${id} at ${row.source.rowOffset}`,
          );
        if (!usedDefinitions.has(sourceId)) {
          usedDefinitions.add(sourceId);
          sources.push(...hint.sources.map(tableSource));
        }
        sequence.push({ sourceId, label: hint.label?.trim() ? hint.label : null });
      }
      if (
        expected &&
        (expected.length !== sequence.length ||
          expected.some(({ sourceId }, index) => sequence[index]?.sourceId !== sourceId))
      )
        throw new Error(
          `Conflicting acquisition hints for ${id} at ${rows.map(({ source }) => source.rowOffset).join(", ")}`,
        );
      expected = sequence;
    }
    if (!rows.length)
      sources.push({ kind: "tableScan", file: "prepared/ed.obb", table: profile.roots.ui });
    const value = expected?.length ? expected : null;
    const missingText = value?.some(({ label }) => label === null);
    const reasonCode = missingText
      ? "localized_text_missing"
      : value
        ? null
        : rows.some(({ sourceIds }) => sourceIds?.includes(0))
          ? "only_zero_acquisition_hint"
          : "configuration_missing";
    const proof: FieldProvenance = {
      entity,
      fieldPath: "acquisitionHints",
      status: missingText ? "unresolved" : value ? "confirmed" : "absent",
      sources,
      ruleId: "client.catalog.acquisition_hints",
      reasonCode,
    };
    return { value, proof };
  };
}
