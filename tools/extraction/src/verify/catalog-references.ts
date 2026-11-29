import assert from "node:assert/strict";
import type { Catalog } from "@loomix/schema/catalog";
import type { FieldEvidence, EvidenceSource } from "../extraction/evidence/domain-schema.ts";
import { fieldSource } from "../extraction/evidence/table.ts";
import type { Tables } from "../extraction/source/decode/tables.ts";
import { plainText } from "../extraction/source/catalog/model.ts";
import { verifyFieldSources } from "./evidence.ts";

export function verifyCatalogReferences(
  catalog: Catalog,
  tables: Tables,
  evidence: readonly FieldEvidence[],
) {
  const fields = evidence.filter(
    (proof) => proof.fieldPath === "description" || proof.fieldPath === "playerItemId",
  );
  const outfits = tables.byId(474);
  const main = tables.byId(318);
  const displays = tables.rows(325);
  const scan = (table: number): EvidenceSource => ({
    kind: "tableScan",
    table,
    file: "prepared/ed.obb",
  });
  for (const item of catalog.items) {
    if (item.kind === "neighborOutfit") {
      const row = outfits.get(item.id);
      assert.ok(row);
      const id = tables.uint(row, 11);
      const target = main.get(id);
      assert.equal(item.playerItemId, target ? id : null, `Player item for outfit ${item.id}`);
      const source = fieldSource(row, [11]);
      if (id !== null) source.rawUint = id;
      const sources: EvidenceSource[] = [source];
      if (id !== null) sources.push(target ? fieldSource(target, [0]) : scan(318));
      verifyFieldSources(
        fields,
        "catalog.items",
        item.id,
        "playerItemId",
        sources,
        id === null ? "absent" : target ? "confirmed" : "unresolved",
        id === null ? "not_configured" : target ? null : "player_item_id_unresolved",
      );
    }
    if (item.kind === "reference") {
      const rows = displays.filter((row) => tables.id(row) === item.id);
      const sources: EvidenceSource[] = [];
      const configured = new Set<boolean>();
      for (const row of rows) {
        const key = tables.uint(row, 27);
        const entry = key ? tables.textmap[key] : undefined;
        configured.add(Boolean(key));
        assert.equal(
          item.description,
          plainText(entry?.nameZh),
          `Reference description ${item.id}`,
        );
        const source = fieldSource(row, [27]);
        if (key !== null) source.rawUint = key;
        sources.push(source);
        if (entry) sources.push(fieldSource({ root: 1, rowOffset: entry.rowOffset }, [1]));
        else if (key) sources.push(scan(1));
      }
      assert.ok(configured.size <= 1, `Conflicting description configuration ${item.id}`);
      if (!rows.length) {
        assert.equal(item.description, null);
        sources.push(scan(325));
      }
      const status =
        item.description !== null ? "confirmed" : configured.has(true) ? "unresolved" : "absent";
      verifyFieldSources(
        fields,
        "catalog.items",
        item.id,
        "description",
        sources,
        status,
        status === "unresolved"
          ? "item_detail_text_unresolved"
          : status === "absent"
            ? "item_detail_not_configured"
            : null,
      );
    }
  }
}
