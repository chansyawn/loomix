import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import type { IngredientCategory } from "../../schema.ts";
import { createGameplayTagIndex } from "@loomix/schema/gameplay-tags";
import {
  buildIngredientCategories,
  ingredientExpressionItemIds,
  parseIngredientExpression,
} from "./recipes.ts";

test("食材分类诊断优先使用显示名，缺名时保留完整内部名", () => {
  const tagIndex = createGameplayTagIndex([
    { id: 1, internalName: "食材", parentId: null, displayName: null, enumName: null },
    { id: 2, internalName: "食材_素菜", parentId: 1, displayName: "素食", enumName: null },
    { id: 3, internalName: "食材_芒果", parentId: 2, displayName: null, enumName: null },
  ]);
  const result = buildIngredientCategories(
    { rows: () => [], string: () => null, uint: () => 0 },
    { tagIndex, tags: () => [] },
    { groups: new Map(), ids: new Set() },
  );
  assert.deepEqual(
    result.categories.map(({ name }) => name),
    ["食材", "素食", "食材_芒果"],
  );
});

const categories: IngredientCategory[] = [
  { id: 1, tagName: "食材_A", name: "A", parentId: null, itemIds: [1, 2] },
  { id: 2, tagName: "食材_B", name: "B", parentId: null, itemIds: [2, 3] },
  { id: 3, tagName: "食材_C", name: "C", parentId: null, itemIds: [3, 4] },
];
const byName = new Map(categories.map((category) => [category.tagName, category]));
const byId = new Map(categories.map((category) => [category.id, category]));

test("parses category, all, any and mixed expressions with & precedence", () => {
  assert.deepEqual(parseIngredientExpression("食材_A", byName).expression, {
    kind: "tag",
    tagId: 1,
  });
  assert.deepEqual(parseIngredientExpression("食材_A&食材_B", byName).expression, {
    kind: "all",
    terms: [
      { kind: "tag", tagId: 1 },
      { kind: "tag", tagId: 2 },
    ],
  });
  assert.deepEqual(parseIngredientExpression("食材_A|食材_B", byName).expression, {
    kind: "any",
    terms: [
      { kind: "tag", tagId: 1 },
      { kind: "tag", tagId: 2 },
    ],
  });
  assert.deepEqual(parseIngredientExpression("食材_A&食材_B|食材_C", byName).expression, {
    kind: "any",
    terms: [
      {
        kind: "all",
        terms: [
          { kind: "tag", tagId: 1 },
          { kind: "tag", tagId: 2 },
        ],
      },
      { kind: "tag", tagId: 3 },
    ],
  });
  assert.deepEqual(
    ingredientExpressionItemIds(
      parseIngredientExpression("食材_A&食材_B|食材_C", byName).expression!,
      byId,
    ),
    [2, 3, 4],
  );
});

test("rejects unknown, empty and unsupported expressions without guessing", () => {
  for (const raw of ["食材_未知", "食材_A||食材_B", "|食材_A", "食材_A&", "(食材_A)"]) {
    const result = parseIngredientExpression(raw, byName);
    assert.equal(result.expression, null, raw);
    assert.ok(result.reason, raw);
  }
});
