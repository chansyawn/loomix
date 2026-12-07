import assert from "node:assert/strict";
import type { Catalog, RecyclePrice } from "@loomix/schema/catalog";
import { fieldSource, textSource } from "../extraction/evidence/table.ts";
import type { FieldEvidence } from "../extraction/evidence/domain-schema.ts";
import type { Tables } from "../extraction/source/decode/tables.ts";
import { profile } from "../profile.ts";
import { groupBy } from "../workflow/group-by.ts";
import { verifyFieldSources } from "./evidence.ts";

export function verifyRecyclePrices(
  catalog: Catalog,
  evidence: readonly FieldEvidence[],
  tables: Tables,
) {
  const ui = groupBy(tables.rows(profile.roots.ui), (row) => tables.id(row));
  const starRows = groupBy(tables.rows(651), (row) => tables.id(row));
  const main = tables.byId(profile.roots.items);
  const clothing = tables.byId(profile.roots.dressUp);
  const recipes = groupBy(tables.rows(profile.roots.recipes), (row) => tables.uint(row, 4));
  const gelianText = textSource(tables, 387386527, "碎钱");
  const wardrobeText = textSource(tables, 88034602, "友邻服饰币");
  const cookingText = textSource(tables, 3495468426, "售卖价格");
  const expected: RecyclePrice[] = [];
  const priceEvidence = evidence.filter(
    (entry) => entry.entity.collection === "catalog.recyclePrices",
  );
  let expectedProofs = 0;
  for (const item of catalog.items) {
    if (item.kind === "reference") continue;
    const rows = ui.get(item.id) ?? [];
    const base = tables.uint(rows[0], 14);
    const wardrobe = tables.uint(rows[0], 37);
    const master = main.get(item.id);
    const price: RecyclePrice = { itemId: item.id };
    if (base && (item.kind !== "dish" || item.cooking)) {
      const sources = [...rows.map((row) => fieldSource(row, [0, 14])), gelianText];
      if (item.kind === "dish") {
        const [recipe, ...duplicates] = recipes.get(item.id) ?? [];
        assert.ok(recipe && !duplicates.length, `Expected one dish recipe for ${item.id}`);
        price.gelian = { kind: "ingredients" };
        sources.push(fieldSource(recipe, [4]), cookingText);
      } else if (item.kind === "creature") {
        const rules = starRows.get(tables.uint(master, 2) ?? 0);
        assert.ok(master && rules?.length, `Missing creature recycle rule ${item.id}`);
        const estimate = (column: number) => {
          const multiplier = tables.float(rules[0], column);
          assert.ok(multiplier && multiplier > 0);
          assert.ok(rules.every((rule) => tables.float(rule, column) === multiplier));
          const basisPoints = Math.round(Number(multiplier.toFixed(4)) * 10_000);
          return Math.floor((base * basisPoints + 5000) / 10_000);
        };
        price.gelian = { kind: "creatureStars", amounts: [estimate(2), estimate(3), estimate(4)] };
        sources.push(
          fieldSource(master, [0, 2]),
          ...rules.map((row) => fieldSource(row, [0, 1, 2, 3, 4])),
        );
      } else {
        price.gelian = { kind: "base", amount: base };
      }
      verifyFieldSources(priceEvidence, "catalog.recyclePrices", item.id, "gelian", sources);
      expectedProofs++;
    }
    if (wardrobe) {
      const outfit = clothing.get(item.id);
      assert.ok(master && tables.uint(master, 2) === 20 && outfit);
      price.neighborWardrobe = wardrobe;
      verifyFieldSources(priceEvidence, "catalog.recyclePrices", item.id, "neighborWardrobe", [
        ...rows.map((row) => fieldSource(row, [0, 37])),
        fieldSource(master, [0, 2]),
        fieldSource(outfit, [0]),
        wardrobeText,
      ]);
      expectedProofs++;
    }
    if (price.gelian || price.neighborWardrobe !== undefined) expected.push(price);
  }
  assert.deepEqual(
    catalog.recyclePrices,
    expected.sort((left, right) => left.itemId - right.itemId),
    "Published recycle prices match frozen sources",
  );
  assert.equal(priceEvidence.length, expectedProofs, "Exact recycle price evidence coverage");
}
