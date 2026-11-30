import { expect, onTestFinished, test } from "vite-plus/test";
import { createFixture, type FixtureRows } from "../neighbors/fixtures/tables.ts";
import { readCookingRecipes } from "./cooking.ts";
import { cookingEvidence } from "./cooking-evidence.ts";
import { FieldEvidenceSchema } from "../../evidence/domain-schema.ts";
import { buildCookingAudit } from "./recipes.ts";
import { readCookingChanceSources } from "./cooking-chance.ts";
import { verifyCookingRecipes } from "../../../verify/cooking.ts";
import {
  collection,
  datasetFixture,
  dish,
} from "../../../../../../packages/schema/tests/fixture.ts";
import { profile } from "../../../profile.ts";

const ingredient = { id: 101, name: "竹子", tagName: "食材_竹子", parentId: null, itemIds: [] };
function cookingFixture(
  recipeFields: Record<number, string | number>,
  levels: number[] = [],
  cookware: FixtureRows[number] = [],
) {
  const recipe: FixtureRows[number][number] = Array(40).fill(null);
  Object.assign(recipe, { 0: 200, 4: 300 }, recipeFields);
  const hints = new Map([
    [4, [profile.cookingChance.unlockText, "烹饪时可能获得奇迹盛宴"] as const],
    [9, [profile.cookingChance.increaseText, "烹饪时获得奇迹盛宴的概率提升了"] as const],
  ]);
  const fixture = createFixture({
    318: [[400], [401]],
    121: [],
    122: [recipe],
    126: cookware,
    125: levels.map((level) => [300, "炖菜", "0:10", level]),
    88: Array.from({ length: 10 }, (_, index) => [
      index + 1,
      index + 1,
      ...Array<null>(8).fill(null),
      hints.get(index + 1)?.[0] ?? null,
    ]),
  });
  const tables = fixture.input.tables;
  for (const [level, [hash, nameZh]] of hints)
    tables.textmap[hash] = {
      index: level,
      nameZh,
      nameEn: null,
      rowOffset: tables.rows(88)[level - 1]!.rowOffset,
    };
  const context = {
    tables,
    main: tables.byId(318),
    recipesByProduct: new Map([[300, tables.rows(122)[0]!]]),
    vocabulary: { difficulties: tables.byId(121), cookware: tables.rows(126) },
  };
  const audit = () =>
    buildCookingAudit({
      tables,
      main: context.main,
      recipeRows: tables.rows(122),
      scope: { groups: new Map([[300, "dishes.item"]]) },
      categoryBuild: {
        categories: [ingredient],
        byTagName: new Map([[ingredient.tagName, ingredient]]),
        unlistedReferences: [],
        associations: [{ categoryId: 101, itemId: 400, listed: false, rowOffset: 0 }],
      },
      tagSources: () => [],
    });
  const chance = () => readCookingChanceSources(tables, new Set([300]));
  return { cleanup: fixture.cleanup, context, audit, chance };
}

test("跳过空槽仍保留物理槽号和单候选标签", ({ onTestFinished }) => {
  const fixture = cookingFixture({ 21: 400, 30: "食材_竹子", 33: 1 });
  onTestFinished(fixture.cleanup);
  const [recipe] = readCookingRecipes(fixture.context, fixture.audit().records, fixture.chance());
  expect(recipe?.slots).toEqual([
    { kind: "item", position: 1, itemId: 400 },
    { kind: "tags", position: 3, expression: { kind: "tag", tagId: 101 }, itemIds: [400] },
  ]);
});
test.each([
  { code: null, rows: [[1, "无编号"]], status: "absent", value: null },
  { code: 1, rows: [[1, "锅", 2]], status: "unresolved", value: null },
  { code: 2, rows: [[1, "锅", 2]], status: "confirmed", value: "锅" },
  {
    code: 2,
    rows: [
      [1, "锅", 2],
      [2, "烤箱", 2],
    ],
    status: "unresolved",
    value: null,
  },
])("厨具代码 $code 和映射表决定依据 $status", ({ code, rows, status, value }) => {
  const levels = Array.from({ length: 10 }, (_, index) => index + 1);
  const fixture = cookingFixture(code === null ? {} : { 16: code }, levels, rows);
  onTestFinished(fixture.cleanup);
  const chance = fixture.chance();
  const recipes = readCookingRecipes(fixture.context, fixture.audit().records, chance);
  expect(recipes[0]!.cookware).toBe(value);
  const catalog = datasetFixture().catalog;
  catalog.items = [{ ...dish(300), cooking: recipes[0]! }];
  catalog.collections = [collection(95208, "dish", [300])];
  const fields = cookingEvidence(fixture.context, recipes, chance).map(
    ({ id, field, ...proof }) => ({
      ...proof,
      entity: { collection: "catalog.items", id },
      fieldPath: field,
    }),
  );
  const proof = fields.find((entry) => entry.fieldPath === "cooking.cookware")!;
  expect(proof.status).toBe(status);
  const verify = () => verifyCookingRecipes(catalog, fixture.context.tables, fields);
  verify();
  proof.status = status === "absent" ? "unresolved" : "absent";
  expect(verify).toThrow(/field evidence status/);
});
const invalidSlots: Record<number, string | number>[] = [
  { 20: "食材_竹子", 21: 400 },
  { 21: 402 },
  { 23: 1 },
  { 20: "食材_未知" },
];
test.each(invalidSlots)("无法确定的正式槽位拒绝发布", (fields) => {
  const fixture = cookingFixture(fields);
  try {
    expect(fixture.audit).toThrow(/Recipe 200 product 300 slot 1 fields 20\/21/);
  } finally {
    fixture.cleanup();
  }
});

test("盛宴等级逐项验收，并拒绝同时改错的产出和字段依据", ({ onTestFinished }) => {
  const levels = Array.from({ length: 10 }, (_, index) => index + 1);
  const fixture = cookingFixture({}, levels);
  onTestFinished(fixture.cleanup);
  const chance = fixture.chance();
  const recipes = readCookingRecipes(fixture.context, fixture.audit().records, chance);
  const catalog = datasetFixture().catalog;
  catalog.items = [{ ...dish(300), cooking: recipes[0]! }];
  catalog.collections = [collection(95208, "dish", [300])];
  const evidence = cookingEvidence(fixture.context, recipes, chance).map(
    ({ owner: _owner, id, field, ...proof }) => ({
      ...proof,
      entity: { collection: "catalog.items", id },
      fieldPath: field,
    }),
  );
  const verify = () => verifyCookingRecipes(catalog, fixture.context.tables, evidence);
  expect(verify).not.toThrow();
  const sources = evidence.find((proof) => proof.fieldPath === "cooking.chanceSource")!.sources;
  sources.pop();
  expect(verify).toThrow(/field evidence sources/);
  recipes[0]!.chanceSource!.dishCategory = "烧烤";
  expect(verify).toThrow();
  const repeated = cookingFixture({}, [...levels.slice(0, 9), 9]);
  onTestFinished(repeated.cleanup);
  expect(repeated.chance).toThrow(/Conflicting cooking chance/);
  expect(() => verifyCookingRecipes(catalog, repeated.context.tables, evidence)).toThrow();
  const incomplete = cookingFixture({}, levels.slice(0, 9));
  onTestFinished(incomplete.cleanup);
  expect(incomplete.chance).toThrow(/Incomplete cooking chance/);
});

test("无固定槽位记录缺失依据，配方和同号物品保留独立身份", ({ onTestFinished }) => {
  const fixture = createFixture({
    318: [[200, { text: "同号菜肴" }, 204]],
    122: [[200, null, 4, null, 300]],
    121: [[4, { text: "入门" }]],
    126: [],
  });
  onTestFinished(fixture.cleanup);
  const { tables } = fixture.input;
  const context = {
    tables,
    main: tables.byId(318),
    recipesByProduct: new Map([[300, tables.rows(122)[0]!]]),
    ingredientCategoryBuild: {
      categories: [],
      byTagName: new Map(),
      unlistedReferences: [],
      associations: [],
    },
    vocabulary: { difficulties: tables.byId(121), cookware: tables.rows(126) },
  };
  const audit = buildCookingAudit({
    tables,
    main: context.main,
    recipeRows: tables.rows(122),
    scope: { groups: new Map([[300, "dishes.item"]]) },
    categoryBuild: context.ingredientCategoryBuild,
    tagSources: () => [],
  });
  const chance = { byProduct: new Map(), records: [] };
  const recipes = readCookingRecipes(context, audit.records, chance);
  const fields = cookingEvidence(context, recipes, chance).map(
    ({ owner: _owner, id, field, ...proof }) => ({
      ...proof,
      entity: { collection: "catalog.items", id },
      fieldPath: field,
    }),
  );
  expect(() => fields.map((field) => FieldEvidenceSchema.parse(field))).not.toThrow();
  expect(fields.find((field) => field.fieldPath === "cooking.slots")).toMatchObject({
    status: "absent",
    reasonCode: "cooking_field_not_configured",
  });
  expect(fields.find((field) => field.fieldPath === "cooking.tastes")).toMatchObject({
    status: "absent",
    reasonCode: "cooking_field_not_configured",
  });
  expect(recipes).toEqual([
    {
      id: 200,
      productId: 300,
      difficultyId: 4,
      cookwareId: null,
      difficulty: "入门",
      unlockCondition: null,
      cookware: null,
      tastes: null,
      slots: [],
      chanceSource: null,
    },
  ]);
});
