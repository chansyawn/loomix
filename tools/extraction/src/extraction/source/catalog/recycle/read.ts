import assert from "node:assert/strict";
import type { RecyclePrice } from "@loomix/schema/catalog";
import type { Item } from "@loomix/schema/catalog";
import { profile } from "../../../../profile.ts";
import { fieldSource, textSource } from "../../../evidence/table.ts";
import type { FieldEvidence } from "../../../evidence/domain-schema.ts";
import type { TableRow } from "../../../types.ts";
import type { Tables } from "../../decode/tables.ts";
import { groupBy } from "../../../../workflow/group-by.ts";

const config = profile.recycling;

type RecyclableItemIdentity = Pick<Item, "id" | "kind"> & { cooking?: object | null };

export function readRecyclePrices(tables: Tables, items: readonly RecyclableItemIdentity[]) {
  const rows = new Map<
    number,
    {
      gelianAmount: number | null;
      wardrobeAmount: number | null;
      rows: TableRow[];
    }
  >();
  for (const row of tables.rows(profile.roots.ui)) {
    const itemId = tables.id(row);
    const gelianAmount = tables.uint(row, config.gelianAmount);
    const wardrobeAmount = tables.uint(row, config.wardrobeAmount);
    const values = { gelianAmount, wardrobeAmount };
    const existing = rows.get(itemId);
    if (existing) {
      assert.deepEqual(
        values,
        {
          gelianAmount: existing.gelianAmount,
          wardrobeAmount: existing.wardrobeAmount,
        },
        `Conflicting recycle amounts for item ${itemId}`,
      );
      existing.rows.push(row);
    } else {
      rows.set(itemId, { ...values, rows: [row] });
    }
  }

  const starRules = tables.rows(config.starPrices).map((row) => ({
    itemType: tables.id(row),
    secondaryKey: tables.uint(row, 1),
    multipliers: [tables.float(row, 2), tables.float(row, 3), tables.float(row, 4)] as const,
    source: fieldSource(row, [0, 1, 2, 3, 4]),
  }));
  const mastery = tables.rows(config.cookingMastery).map((row) => ({
    grade: tables.id(row),
    saleBonusBasisPoints: tables.uint(row, 6),
    source: fieldSource(row, [0, 6]),
  }));
  const masterItems = tables.byId(profile.roots.items);
  const outfits = tables.byId(profile.roots.dressUp);
  const recipes = groupBy(tables.rows(profile.roots.recipes), (row) => tables.uint(row, 4));
  const gelianText = textSource(tables, config.text.gelian, "碎钱");
  const wardrobeText = textSource(tables, config.text.wardrobe, "友邻服饰币");
  const cookingText = textSource(tables, config.text.cooking, "售卖价格");
  const proofs: FieldEvidence[] = [];
  const prices: RecyclePrice[] = [];
  const listedIds = new Set<number>();
  for (const item of items) {
    if (item.kind === "reference") continue;
    listedIds.add(item.id);
    const row = rows.get(item.id);
    if (!row) continue;
    const price: RecyclePrice = { itemId: item.id };
    const master = masterItems.get(item.id);
    const base = row.gelianAmount;
    if (base !== null && base > 0) {
      let sources = [
        ...row.rows.map((source) => fieldSource(source, [0, config.gelianAmount])),
        gelianText,
      ];
      if (item.kind === "dish" && item.cooking) {
        const [recipe, ...duplicates] = recipes.get(item.id) ?? [];
        assert.ok(recipe && !duplicates.length, `Expected one recycle recipe for dish ${item.id}`);
        price.gelian = { kind: "ingredients" };
        sources = [...sources, fieldSource(recipe, [4]), cookingText];
      } else if (item.kind === "creature") {
        const rules = starRules.filter((rule) => rule.itemType === tables.uint(master, 2));
        const multipliers = rules[0]?.multipliers;
        assert.ok(master && multipliers, `Missing recycle star rules for creature ${item.id}`);
        assert.ok(
          rules.every((rule) =>
            rule.multipliers.every((value, index) => value === multipliers[index]),
          ),
          `Ambiguous recycle star rules for creature ${item.id}`,
        );
        const estimate = (multiplier: number | null) => {
          assert.ok(
            multiplier !== null && multiplier > 0,
            `Missing recycle multiplier for ${item.id}`,
          );
          const basisPoints = Math.round(multiplier * 10_000);
          assert.ok(Math.abs(multiplier * 10_000 - basisPoints) < 0.002);
          return Math.round((base * basisPoints) / 10_000);
        };
        price.gelian = {
          kind: "creatureStars",
          amounts: [estimate(multipliers[0]), estimate(multipliers[1]), estimate(multipliers[2])],
        };
        sources = [...sources, fieldSource(master, [0, 2]), ...rules.map((rule) => rule.source)];
      } else if (item.kind !== "dish") {
        price.gelian = { kind: "base", amount: base };
      }
      if (price.gelian)
        proofs.push({
          entity: { collection: "catalog.recyclePrices", id: item.id },
          fieldPath: "gelian",
          status: "confirmed",
          sources,
          ruleId: `client.catalog.recycle.gelian.${price.gelian.kind}`,
          reasonCode: null,
        });
    }
    if (row.wardrobeAmount) {
      const outfit = outfits.get(item.id);
      assert.ok(
        master && tables.uint(master, 2) === config.clothingType && outfit,
        `Invalid wardrobe recycle identity ${item.id}`,
      );
      price.neighborWardrobe = row.wardrobeAmount;
      proofs.push({
        entity: { collection: "catalog.recyclePrices", id: item.id },
        fieldPath: "neighborWardrobe",
        status: "confirmed",
        sources: [
          ...row.rows.map((source) => fieldSource(source, [0, config.wardrobeAmount])),
          fieldSource(master, [0, 2]),
          fieldSource(outfit, [0]),
          wardrobeText,
        ],
        ruleId: "client.catalog.recycle.wardrobe.configuration_amount",
        reasonCode: null,
      });
    }
    if (price.gelian || price.neighborWardrobe !== undefined) prices.push(price);
  }
  return {
    prices: prices.sort((left, right) => left.itemId - right.itemId),
    proofs,
    diagnostics: {
      amountRows: [...rows].flatMap(([itemId, { gelianAmount, wardrobeAmount, rows }]) =>
        gelianAmount === null && wardrobeAmount === null
          ? []
          : [
              {
                itemId,
                gelianAmount,
                wardrobeAmount,
                listed: listedIds.has(itemId),
                sources: rows.map((row) =>
                  fieldSource(row, [0, config.gelianAmount, config.wardrobeAmount]),
                ),
                compareAmounts: rows.map((row) => ({
                  amount: tables.uint(row, 13),
                  source: fieldSource(row, [0, 13]),
                })),
              },
            ],
      ),
      starRules,
      mastery,
    },
  };
}
