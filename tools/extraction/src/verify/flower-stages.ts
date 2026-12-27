import assert from "node:assert/strict";
import type { Catalog } from "@loomix/schema/catalog";
import type { FieldProvenance, TableFieldSource } from "../extraction/evidence/domain-schema.ts";
import { fieldSource, textSource } from "../extraction/evidence/table.ts";
import type { Tables } from "../extraction/source/decode/tables.ts";
import type { TableRow } from "../extraction/types.ts";
import { profile } from "../profile.ts";
import { verifyFieldSources } from "./evidence.ts";

export function verifyFlowerStages(
  tables: Tables,
  catalog: Catalog,
  evidence: readonly FieldProvenance[],
  seedStages: ReadonlySet<number>,
) {
  const expected = new Set<number>();
  const stocks = catalog.items.filter((item) => item.kind === "flowerPlant");
  if (!stocks.length) return expected;
  const main = tables.byId(profile.roots.items);
  const flowers = tables.byId(profile.roots.flowerStages);
  const links = tables.rows(profile.roots.plantStageLinks);
  const displays = tables
    .rows(profile.roots.ui)
    .filter((row) => tables.uint(main.get(tables.id(row)), 2) === 27);
  const proofs = new Map(
    evidence
      .filter((proof) => proof.entity.collection === "catalog.items")
      .map((proof) => [`${proof.entity.id}:${proof.fieldPath}`, proof]),
  );
  const verify = (id: number, field: string, sources: TableFieldSource[]) => {
    const proof = proofs.get(`${id}:${field}`);
    verifyFieldSources(proof ? [proof] : [], "catalog.items", id, field, sources);
  };
  const hasHybridTag = (row: TableRow) =>
    tables
      .string(row, 13)
      ?.split(/[,;，]/)
      .some((tag) => tag.trim() === "杂交花");

  for (const stock of stocks) {
    const { id, harvestItemId, budItemId, seedlingItemId } = stock;
    const row = flowers.get(id)!;
    assert.equal(tables.uint(row, 3), budItemId, `Independent flower bud ${id}`);
    const buds = links.filter((link) => tables.uint(link, 2) === id);
    assert.deepEqual(
      buds.map((link) => tables.id(link)),
      [budItemId],
    );
    const budSources = [fieldSource(row, [0, 3]), fieldSource(buds[0], [0, 2])];
    verify(id, "budItemId", budSources);
    if (!seedStages.has(budItemId)) verify(budItemId, "kind", budSources);

    const direct = links.filter((link) => tables.uint(link, 2) === budItemId);
    let sources: TableFieldSource[];
    if (direct.length) {
      assert.deepEqual(
        direct.map((link) => tables.id(link)),
        [seedlingItemId],
      );
      sources = [...budSources, fieldSource(direct[0], [0, 2])];
    } else {
      const plant = main.get(id)!;
      const flower = main.get(harvestItemId)!;
      const seedling = main.get(seedlingItemId)!;
      assert.ok(hasHybridTag(plant) && hasHybridTag(seedling));
      assert.ok(!links.some((link) => tables.id(link) === seedlingItemId));
      for (const field of [8, 9])
        assert.equal(tables.string(seedling, field), tables.string(plant, field));
      const name = tables.text(flower, 1);
      assert.ok(name);
      const phrase = `意外产生的${name}的花苗，`;
      const matches = displays.filter((display) => tables.text(display, 27)?.startsWith(phrase));
      assert.deepEqual(
        new Set(matches.map((display) => tables.id(display))),
        new Set([seedlingItemId]),
        `Independent hybrid seedling ${id}`,
      );
      sources = [
        fieldSource(row, [0, 1, 2]),
        fieldSource(plant, [0, 8, 9, 13]),
        fieldSource(flower, [0, 1]),
        textSource(tables, tables.uint(flower, 1)!, name),
        fieldSource(seedling, [0, 2, 8, 9, 13]),
        fieldSource(matches[0], [0, 27]),
        textSource(tables, tables.uint(matches[0], 27)!, phrase),
      ];
    }
    verify(id, "seedlingItemId", sources);
    if (!seedStages.has(seedlingItemId)) verify(seedlingItemId, "kind", sources);
    for (const stage of [seedlingItemId, budItemId]) {
      assert.ok(!expected.has(stage), `Shared flower stage ${stage}`);
      expected.add(stage);
    }
  }
  return expected;
}
