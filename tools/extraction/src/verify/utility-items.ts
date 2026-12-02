import assert from "node:assert/strict";
import type { Dataset } from "@loomix/schema/dataset";
import type { EvidenceSource, FieldEvidence } from "../extraction/evidence/domain-schema.ts";
import { fieldSource } from "../extraction/evidence/table.ts";
import { plainText } from "../extraction/source/catalog/model.ts";
import type { Tables } from "../extraction/source/decode/tables.ts";
import { profile } from "../profile.ts";
import { verifyFieldSources } from "./evidence.ts";

export function verifyUtilityItems(
  { catalog, hairDyeing }: Dataset,
  tables: Tables,
  evidence: readonly FieldEvidence[],
  existing: ReadonlySet<number>,
): number[] {
  const candidates = new Map<number, EvidenceSource[]>();
  const fields = new Map(
    evidence.map((proof) => [
      `${proof.entity.collection}:${proof.entity.id}:${proof.fieldPath}`,
      proof,
    ]),
  );
  function admit(id: number, key: string) {
    const proof = fields.get(key);
    assert.ok(proof?.status === "confirmed", `Missing verified utility item relation ${key}`);
    const sources = candidates.get(id) ?? [];
    sources.push(...proof.sources);
    candidates.set(id, sources);
  }
  for (const group of hairDyeing.colorGroups) {
    for (const cost of [group.unlock.unlockCost, group.unlock.dyeCost])
      if (cost) admit(cost.itemId, `hairDyeing.colorGroups:${group.id}:unlock`);
  }
  const main = tables.byId(profile.roots.items);
  const typeField = profile.fields.items.type;
  for (const offer of catalog.purchaseOffers) {
    const id = offer.currencyItemId;
    assert.equal(tables.uint(main.get(id), typeField), 99, `Payment item type ${id}`);
    admit(id, `catalog.purchaseOffers:${offer.id}:currencyItemId`);
  }
  const items = new Map(catalog.items.map((item) => [item.id, item]));
  const expected: number[] = [];
  for (const [id, sources] of candidates) {
    const row = main.get(id);
    const name = plainText(tables.text(row, profile.fields.items.name));
    assert.ok(row && name, `Independent utility item identity ${id}`);
    if (existing.has(id)) continue;
    expected.push(id);
    assert.equal(items.get(id)?.name, name, `Independent utility item name ${id}`);
    verifyFieldSources(evidence, "catalog.items", id, "kind", [
      fieldSource(row, [0, typeField]),
      ...sources,
    ]);
  }
  assert.deepEqual(
    catalog.items
      .filter((item) => item.kind === "utilityItem")
      .map(({ id }) => id)
      .sort((a, b) => a - b),
    expected.sort((a, b) => a - b),
    "Exact utility item admission",
  );
  return expected;
}
