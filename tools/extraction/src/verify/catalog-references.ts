import assert from "node:assert/strict";
import type { Catalog } from "@loomix/schema/catalog";
import type { FieldProvenance, EvidenceSource } from "../extraction/evidence/domain-schema.ts";
import { fieldSource } from "../extraction/evidence/table.ts";
import type { Tables } from "../extraction/source/decode/tables.ts";
import { plainText } from "../extraction/source/catalog/model.ts";
import { verifyFieldSources } from "./evidence.ts";
import { profile } from "../profile.ts";

export function verifyCatalogReferences(
  catalog: Catalog,
  tables: Tables,
  evidence: readonly FieldProvenance[],
) {
  const fields = evidence.filter(
    (proof) =>
      proof.fieldPath === "description" ||
      proof.fieldPath === "playerItemId" ||
      proof.fieldPath === "rarity",
  );
  const outfits = tables.byId(profile.roots.neighborOutfits);
  const main = tables.byId(profile.roots.items);
  const playerClothingIds = new Set(
    catalog.items.filter((item) => item.kind === "clothing").map((item) => item.id),
  );
  const displays = tables.rows(profile.roots.ui);
  const playerItemField = profile.fields.neighborOutfitModels + 4;
  const scan = (table: number): EvidenceSource => ({
    kind: "tableScan",
    table,
    file: "prepared/ed.obb",
  });
  for (const item of catalog.items) {
    if (item.kind === "neighborOutfit") {
      const row = outfits.get(item.id);
      assert.ok(row);
      const id = tables.uint(row, playerItemField);
      const target = main.get(id);
      const matching = item.id >= 1_000_000 && id !== null && playerClothingIds.has(id);
      assert.equal(item.playerItemId, matching ? id : null, `Player item for outfit ${item.id}`);
      const source = fieldSource(row, [playerItemField]);
      if (id !== null) source.rawUint = id;
      const sources: EvidenceSource[] = [source];
      if (id !== null) sources.push(target ? fieldSource(target, [0]) : scan(profile.roots.items));
      verifyFieldSources(
        fields,
        "catalog.items",
        item.id,
        "playerItemId",
        sources,
        id === null ? "absent" : matching ? "confirmed" : "unresolved",
        id === null
          ? "not_configured"
          : matching
            ? null
            : target
              ? "player_item_id_outside_matching_scope"
              : "player_item_id_unresolved",
      );
    }
    if (
      item.kind === "reference" ||
      item.kind === "appearanceUnlockCard" ||
      item.kind === "neighborHouseBlueprint" ||
      item.kind === "roadUnlock" ||
      item.kind === "decalGroupUnlock" ||
      item.kind === "utilityItem"
    ) {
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
          `Related item description ${item.id}`,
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
        sources.push(scan(profile.roots.ui));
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
      if (item.kind !== "reference") {
        for (const row of rows)
          assert.equal(item.rarity, tables.uint(row, 15, 0), `Related item rarity ${item.id}`);
        if (!rows.length) assert.equal(item.rarity, null);
        verifyFieldSources(
          fields,
          "catalog.items",
          item.id,
          "rarity",
          rows.length ? rows.map((row) => fieldSource(row, [0, 15])) : [scan(profile.roots.ui)],
          rows.length ? "confirmed" : "absent",
          rows.length ? null : "configuration_missing",
        );
      }
    }
  }
}
