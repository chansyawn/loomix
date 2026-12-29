import assert from "node:assert/strict";
import type { Catalog } from "@loomix/schema/catalog";
import type { Tables } from "../extraction/source/decode/tables.ts";
import type { ClientReadRecords } from "../extraction/model.ts";
import type { EvidenceSource, FieldProvenance } from "../extraction/evidence/domain-schema.ts";
import type { TableRow } from "../extraction/types.ts";
import { verifyFieldSources } from "./evidence.ts";
import { profile } from "../profile.ts";

export function verifyCookingItems(
  catalog: Catalog,
  tables: Tables,
  exclusions: ClientReadRecords["diagnostics"]["cookingItemExclusions"],
) {
  const products = new Set(
    catalog.items.filter((item) => item.kind === "dish").map((item) => item.id),
  );
  const recipes = tables.byId(profile.roots.recipes);
  const expected = new Map<number, number>();
  const excluded = new Map<number, { productItemId: number | null; reason: string }>();
  for (const row of tables.rows(profile.roots.items)) {
    if (tables.uint(row, 2) !== 300) continue;
    const id = tables.id(row);
    const recipe = recipes.get(id);
    const productItemId = tables.uint(recipe, 4);
    if (productItemId !== null && products.has(productItemId)) expected.set(id, productItemId);
    else excluded.set(id, { productItemId, reason: recipe ? "outside_dishes" : "no_recipe" });
  }
  const items = catalog.items.filter((item) => item.kind === "cookingRecipeItem");
  assert.deepEqual(
    new Map(items.map((item) => [item.id, item.dishId])),
    expected,
    "Independent cooking recipe item products",
  );
  assert.equal(items.length, expected.size);
  assert.deepEqual(
    new Map(exclusions.map(({ id, productItemId, reason }) => [id, { productItemId, reason }])),
    excluded,
    "Independent cooking item exclusions",
  );
  assert.equal(exclusions.length, excluded.size);
  const main = tables.byId(profile.roots.items);
  for (const item of items) assert.equal(item.name, tables.text(main.get(item.id), 1)?.trim());
  return expected.keys();
}

export function verifyCookingRecipes(
  catalog: Catalog,
  tables: Tables,
  evidence: readonly FieldProvenance[],
): void {
  const dishes = catalog.items.flatMap((item) => (item.kind === "dish" ? [item] : []));
  const file = "prepared/ed.obb";
  const source = (row: TableRow, fields: number[]): EvidenceSource => ({
    kind: "table",
    file,
    table: row.root,
    rowOffset: row.rowOffset,
    fields,
  });
  const main = tables.byId(profile.roots.items);
  const chanceRows = tables.rows(profile.roots.cookingChanceSources);
  const recipeFields = profile.fields.recipes;
  const feast = catalog.collections.find((collection) => collection.id === 95208);
  assert.deepEqual(
    [...new Set(chanceRows.map((row) => tables.id(row)))].sort((left, right) => left - right),
    feast?.memberIds,
  );
  const milestones = ["烹饪时可能获得奇迹盛宴", "烹饪时获得奇迹盛宴的概率提升了"].map((text) => {
    const rows = tables
      .rows(profile.roots.chefLevels)
      .filter((row) => tables.text(row, 10) === text);
    assert.equal(rows.length, 1, text);
    return rows[0]!;
  });
  const levelSources = milestones.flatMap((row) => [
    source(row, [1]),
    source(row, [10]),
    source({ root: 1, rowOffset: tables.textmap[tables.uint(row, 10)!]!.rowOffset }, [1]),
  ]);
  const rows = new Map(
    tables
      .rows(profile.roots.recipes)
      .filter((row) => dishes.some((dish) => dish.id === tables.uint(row, 4, 0)))
      .map((row) => [tables.uint(row, 4)!, row]),
  );
  assert.deepEqual(
    dishes.filter((dish) => dish.cookingRecipe !== null).map((dish) => dish.id),
    dishes.map((dish) => dish.id).filter((id) => rows.has(id)),
    "Independent cooking products",
  );
  for (const dish of dishes) {
    const row = rows.get(dish.id);
    if (!row || !dish.cookingRecipe) continue;
    const difficulty = tables.byId(profile.roots.recipeDifficulty).get(tables.uint(row, 2));
    assert.equal(dish.cookingRecipe.difficultyId, tables.uint(row, 2));
    assert.equal(dish.cookingRecipe.difficulty, tables.text(difficulty, 1));
    assert.equal(
      dish.cookingRecipe.unlockCondition === null,
      tables.string(difficulty, 2) === null,
    );
    const taste = tables.string(row, recipeFields.tastes);
    assert.deepEqual(
      dish.cookingRecipe.tastes,
      taste
        ? [...new Set(taste.split("|"))].map((value) => ({ 甜: "sweet", 咸: "salty" })[value])
        : null,
    );
    const code = tables.uint(row, recipeFields.cookware);
    const cookware = tables
      .rows(profile.roots.cookware)
      .filter((entry) => code !== null && tables.uint(entry, 2) === code);
    const cookwareName = cookware.length === 1 ? tables.string(cookware[0], 1) : null;
    assert.equal(
      dish.cookingRecipe.cookwareId,
      cookware.length === 1 ? tables.id(cookware[0]!) : null,
    );
    assert.equal(dish.cookingRecipe.cookware, cookwareName);
    const cookwareSources: EvidenceSource[] = [
      {
        kind: "table",
        file,
        table: profile.roots.recipes,
        rowOffset: row.rowOffset,
        fields: [recipeFields.cookware],
        ...(code === null ? {} : { rawUint: code }),
      },
      ...cookware.map((entry) => source(entry, [1, 2])),
    ];
    if (code !== null && !cookware.length)
      cookwareSources.push({ kind: "tableScan", table: profile.roots.cookware, file });
    verifyFieldSources(
      evidence,
      "catalog.items",
      dish.id,
      "cookingRecipe.cookware",
      cookwareSources,
      code === null ? "absent" : cookwareName === null ? "unresolved" : "confirmed",
      code === null
        ? "cooking_field_not_configured"
        : cookwareName === null
          ? "cookware_code_unresolved"
          : null,
    );
    const verify = (field: string, sources: EvidenceSource[], present: boolean) =>
      verifyFieldSources(
        evidence,
        "catalog.items",
        dish.id,
        `cookingRecipe.${field}`,
        sources,
        present ? "confirmed" : "absent",
        present ? null : "cooking_field_not_configured",
      );
    const itemFields = recipeFields.slotTags.map((field) => field + 1);
    const fields = recipeFields.slotTags.flatMap((field) => [field, field + 1]);
    const slots = fields.filter((field) => tables.fields(row)[field] != null);
    verify("slots", [source(row, [0, 4, ...fields])], slots.length > 0);
    slots.forEach((field, index) => {
      const sources = [source(row, [0, 4, field])];
      if (itemFields.includes(field)) sources.push(source(main.get(tables.uint(row, field))!, [0]));
      verify(`slots.${index}`, sources, true);
    });
    const matches = chanceRows.filter((entry) => tables.id(entry) === dish.id);
    if (matches.length) {
      assert.deepEqual(
        matches.map((entry) => tables.uint(entry, 3)!).sort((left, right) => left - right),
        [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
      );
      const categories = new Set(matches.map((entry) => tables.string(entry, 1)));
      assert.equal(categories.size, 1);
      assert.deepEqual(dish.cookingRecipe.chanceSource, {
        dishCategory: tables.string(matches[0], 1),
        minChefLevel: tables.uint(milestones[0], 1),
        increasedChanceAtChefLevel: tables.uint(milestones[1], 1),
      });
      verify(
        "chanceSource",
        [...levelSources, ...matches.map((entry) => source(entry, [0, 1, 2, 3]))],
        true,
      );
    } else {
      assert.equal(dish.cookingRecipe.chanceSource, null);
      verify(
        "chanceSource",
        [{ kind: "tableScan", file, table: profile.roots.cookingChanceSources }],
        false,
      );
    }
  }
}
