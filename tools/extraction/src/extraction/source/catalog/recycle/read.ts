import assert from "node:assert/strict";
import type { Item, RecyclePrice, RecyclePriceValue } from "@loomix/schema/catalog";
import { profile } from "../../../../profile.ts";
import { fieldSource, textSource } from "../../../evidence/table.ts";
import type { EvidenceSource, FieldEvidence } from "../../../evidence/domain-schema.ts";
import type { TableRow } from "../../../types.ts";
import type { Tables } from "../../decode/tables.ts";
import { groupBy } from "../../../../workflow/group-by.ts";

const config = profile.recycling;

type RecyclableItemIdentity = Pick<Item, "id" | "kind"> & { cooking?: object | null };

export function readRecyclePrices(tables: Tables, items: readonly RecyclableItemIdentity[]) {
  const rows = new Map<
    number,
    {
      glennsGoodsAmount: number | null;
      wardrobeAmount: number | null;
      rows: TableRow[];
    }
  >();
  for (const row of tables.rows(profile.roots.ui)) {
    const itemId = tables.id(row);
    const glennsGoodsAmount = tables.uint(row, config.glennsGoodsAmount);
    const wardrobeAmount = tables.uint(row, config.wardrobeAmount);
    const values = { glennsGoodsAmount, wardrobeAmount };
    const existing = rows.get(itemId);
    if (existing) {
      assert.deepEqual(
        values,
        {
          glennsGoodsAmount: existing.glennsGoodsAmount,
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
  const stores = tables.byId(profile.purchases.stores);
  const outfits = tables.byId(profile.roots.clothing);
  const recipes = groupBy(tables.rows(profile.roots.recipes), (row) => tables.uint(row, 4));
  const cookingText = textSource(tables, config.text.cooking, "售卖价格");
  const proofs: FieldEvidence[] = [];
  const prices: RecyclePrice[] = [];
  const channels = {
    glennsGoods: {
      storeId: 1,
      currencyItemId: 200002,
      text: config.text.glennsGoods,
      name: "碎钱",
    },
    neighborWardrobe: {
      storeId: 8,
      currencyItemId: 200014,
      text: config.text.wardrobe,
      name: "友邻服饰币",
    },
  } as const;
  function record(
    shopId: keyof typeof channels,
    itemId: number,
    price: RecyclePriceValue,
    itemRows: readonly TableRow[],
    priceSources: EvidenceSource[],
  ) {
    const { storeId, currencyItemId, text, name } = channels[shopId];
    const store = stores.get(storeId);
    const currency = masterItems.get(currencyItemId);
    assert.ok(store && currency, `Missing recycle store or currency for ${shopId}`);
    const currencyText = textSource(tables, text, name);
    const id = `${shopId}:${itemId}`;
    prices.push({ id, shopId, itemId, currencyItemId, price });
    const fields = {
      shopId: [fieldSource(store, [0, 1]), currencyText],
      itemId: itemRows.map((row) => fieldSource(row, [0])),
      currencyItemId: [fieldSource(currency, [0]), currencyText],
      price: [...priceSources, currencyText],
    };
    for (const [fieldPath, sources] of Object.entries(fields))
      proofs.push({
        entity: { collection: "catalog.recyclePrices", id },
        fieldPath,
        status: "confirmed",
        sources,
        ruleId: `client.catalog.recycle.${shopId}.${fieldPath}`,
        reasonCode: null,
      });
  }

  const listedIds = new Set<number>();
  for (const item of items) {
    if (item.kind === "reference") continue;
    listedIds.add(item.id);
    const row = rows.get(item.id);
    if (!row) continue;
    const master = masterItems.get(item.id);
    const base = row.glennsGoodsAmount;
    if (base !== null && base > 0 && (item.kind !== "dish" || item.cooking)) {
      const sources: EvidenceSource[] = row.rows.map((source) =>
        fieldSource(source, [0, config.glennsGoodsAmount]),
      );
      let price: RecyclePriceValue;
      if (item.kind === "dish") {
        const [recipe, ...duplicates] = recipes.get(item.id) ?? [];
        assert.ok(recipe && !duplicates.length, `Expected one recycle recipe for dish ${item.id}`);
        price = { kind: "ingredients" };
        sources.push(fieldSource(recipe, [4]), cookingText);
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
        price = {
          kind: "creatureStars",
          amounts: [estimate(multipliers[0]), estimate(multipliers[1]), estimate(multipliers[2])],
        };
        sources.push(fieldSource(master, [0, 2]), ...rules.map((rule) => rule.source));
      } else {
        price = { kind: "base", amount: base };
      }
      record("glennsGoods", item.id, price, row.rows, sources);
    }
    if (row.wardrobeAmount) {
      const outfit = outfits.get(item.id);
      assert.ok(
        master && tables.uint(master, 2) === config.clothingType && outfit,
        `Invalid wardrobe recycle identity ${item.id}`,
      );
      record("neighborWardrobe", item.id, { kind: "base", amount: row.wardrobeAmount }, row.rows, [
        ...row.rows.map((source) => fieldSource(source, [0, config.wardrobeAmount])),
        fieldSource(master, [0, 2]),
        fieldSource(outfit, [0]),
      ]);
    }
  }
  return {
    prices: prices.sort(
      (left, right) => left.itemId - right.itemId || left.shopId.localeCompare(right.shopId, "en"),
    ),
    proofs,
    diagnostics: {
      amountRows: [...rows].flatMap(([itemId, { glennsGoodsAmount, wardrobeAmount, rows }]) =>
        glennsGoodsAmount === null && wardrobeAmount === null
          ? []
          : [
              {
                itemId,
                glennsGoodsAmount,
                wardrobeAmount,
                listed: listedIds.has(itemId),
                sources: rows.map((row) =>
                  fieldSource(row, [0, config.glennsGoodsAmount, config.wardrobeAmount]),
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
