import assert from "node:assert/strict";
import type { Dataset } from "@loomix/schema/dataset";
import type { EvidenceSource, FieldProvenance } from "../extraction/evidence/domain-schema.ts";
import { fieldSource, uintSource } from "../extraction/evidence/table.ts";
import { plainText } from "../extraction/source/catalog/model.ts";
import type { Tables } from "../extraction/source/decode/tables.ts";
import { profile } from "../profile.ts";
import { verifyFieldSources } from "./evidence.ts";

export function verifyUtilityItems(
  { catalog, hairDyeing, gameplayTags }: Dataset,
  tables: Tables,
  evidence: readonly FieldProvenance[],
  existing: ReadonlySet<number>,
  tagSources: (name: string) => EvidenceSource[],
  giftBoxes: ReadonlyMap<number, EvidenceSource[]>,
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
  for (const row of [...tables.rows(698), ...tables.rows(696)]) {
    for (const field of row.root === 698 ? [4, 6] : [3]) {
      const id = tables.uint(row, field);
      if (!id) continue;
      assert.equal(tables.uint(main.get(id), typeField), 99, `Keepsake currency type ${id}`);
      candidates.set(id, [...(candidates.get(id) ?? []), fieldSource(row, [0, field])]);
    }
  }
  const items = new Map(catalog.items.map((item) => [item.id, item]));
  const root = gameplayTags.tags.find((tag) => tag.internalName === "肥料袋");
  const types = new Set(
    gameplayTags.tags
      .filter(
        (tag) =>
          tag.parentId === root?.id && ["增产肥", "提质肥", "缩时肥"].includes(tag.internalName),
      )
      .map((tag) => tag.internalName),
  );
  for (const row of main.values()) {
    const tags = (tables.string(row, 6) ?? "")
      .split(/[,;，]/)
      .map((part) => part.trim())
      .filter((name) => types.has(name));
    if (!tags.length) continue;
    const id = tables.id(row);
    const displays = tables.rows(profile.roots.ui).filter((display) => tables.id(display) === id);
    if (!displays.length || !displays.every((display) => plainText(tables.text(display, 27))))
      continue;
    candidates.set(id, [
      ...(candidates.get(id) ?? []),
      fieldSource(row, [0, 6]),
      ...tags.flatMap(tagSources),
      ...displays.flatMap((display) => {
        const key = tables.uint(display, 27)!;
        return [
          uintSource(display, 27, key),
          fieldSource(
            { root: profile.roots.textmap, rowOffset: tables.textmap[key]!.rowOffset },
            [1],
          ),
        ];
      }),
    ]);
  }
  for (const [id, sources] of giftBoxes)
    candidates.set(id, [...(candidates.get(id) ?? []), ...sources]);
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
