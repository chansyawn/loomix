import { describe, expect, it } from "vite-plus/test";
import { getLocale, overwriteGetLocale } from "@/paraglide/runtime.js";
import { categoryExpression, ingredientsFixture, recipeFixture } from "./fixture";
import {
  buildIngredientsData,
  ingredientConditionLabel,
  ingredientLeafTags,
  ingredientUsage,
} from "./model";

describe("ingredient relationships", () => {
  it("可浏览的无标签物品按指定槽反查，多个命中保留槽号", () => {
    const { input } = ingredientsFixture();
    input.dishes.items.push(
      recipeFixture(110, [
        { position: 2, kind: "item", itemId: 8 },
        { position: 3, kind: "item", itemId: 9 },
        { position: 4, kind: "item", itemId: 8 },
      ]),
    );
    const data = buildIngredientsData(input);
    expect(ingredientUsage(data, 8)).toMatchObject({
      tags: [],
      dishes: [{ dish: { id: 110 }, conditions: [{ position: 2 }, { position: 4 }] }],
    });
    expect(data.ingredientCandidatesByDishId.get(110)).toEqual([8]);
    expect(ingredientUsage(data, 9)).toBeNull();
  });
  it("indexes browsable ingredients with group assignments from the tag source", () => {
    const { data } = ingredientsFixture();
    expect([...data.itemsById.keys()]).toEqual([5, 6, 1, 2, 3, 4]);
    expect(data.tagSource.byId.get(21)?.group).toBe("ingredientColors");
    expect(data.tagSource.byId.get(31)?.group).toBe("ingredientQualities");
    expect(data.tagSource.byId.get(11)?.group).toBe("ingredientCategories");
    expect(data.tagSource.visibleIds.has(40)).toBe(false);
  });

  it("preserves resolved intersections instead of matching every item sharing one category", () => {
    const { data } = ingredientsFixture();
    expect(data.dishesByItemId.get(5)).toBeUndefined();
    expect(data.dishesByItemId.get(6)?.map((match) => match.dish.id)).toEqual([101]);
    expect(data.dishesByItemId.get(6)?.[0].conditions[0].label).toBe("虾类 且 特优");
    expect(data.dishesByItemId.get(2)?.some((match) => match.dish.id === 101)).toBe(false);
    expect(data.dishesByItemId.get(4)?.map((match) => match.dish.id)).toEqual([102]);
  });

  it("deduplicates dishes and candidate IDs while retaining every matching slot", () => {
    const { data } = ingredientsFixture();
    const matches = data.dishesByItemId.get(1)!;
    expect(matches.map((match) => match.dish.id)).toEqual([100, 102]);
    expect(matches[0].conditions.map((condition) => condition.position)).toEqual([1, 2]);
  });

  it("indexes browsable recipe candidates without losing compound conditions", () => {
    const { data } = ingredientsFixture();
    expect(data.ingredientCandidatesByDishId.get(101)).toEqual([6]);
    expect(data.ingredientCandidatesByDishId.get(103)).toBeUndefined();
    expect(data.dishesByItemId.get(6)?.[0].conditions[0].label).toBe("虾类 且 特优");
  });

  it("skips unconfirmed slots without discarding known slots or treating confirmed empty recipes as unknown", () => {
    const { data } = ingredientsFixture();
    expect(data.dishesByItemId.get(1)?.map((match) => match.dish.id)).not.toContain(106);
    expect(data.dishesByItemId.get(4)?.map((match) => match.dish.id)).toEqual([102]);
  });

  it("exposes useful ingredient tags and hides cooking sections for noningredients", () => {
    const { data } = ingredientsFixture();
    expect(ingredientUsage(data, 2)?.tags.map((category) => category.id)).toEqual([
      2, 10, 11, 21, 31,
    ]);
    expect(ingredientUsage(data, 5)).toMatchObject({ dishes: [] });
    expect(ingredientUsage(data, 8)).toBeNull();
    expect(ingredientUsage(data, 9)).toBeNull();
  });

  it("returns every leaf tag without structural or parent categories", () => {
    const { data } = ingredientsFixture();
    expect(ingredientLeafTags(data, 2).map((category) => category.id)).toEqual([11, 21, 31]);
    expect(ingredientLeafTags(data, 5).map((category) => category.id)).toEqual([13]);
  });

  it("formats nested alternatives without losing boolean grouping", () => {
    const { data } = ingredientsFixture();
    expect(
      ingredientConditionLabel(
        {
          kind: "all",
          terms: [
            { kind: "any", terms: [categoryExpression(11), categoryExpression(12)] },
            categoryExpression(31),
          ],
        },
        data.tagSource.byId,
      ),
    ).toBe("（番茄 或 水果类） 且 特优");
    expect(ingredientConditionLabel(categoryExpression(999), data.tagSource.byId)).toBe(
      "未收录类别",
    );
  });

  it("按当前语言连接食材条件并保留嵌套分组", () => {
    const original = getLocale;
    const tags = new Map([
      [11, { name: "Fruit" }],
      [12, { name: "Flower" }],
      [31, { name: "Stellar" }],
    ]);
    try {
      overwriteGetLocale(() => "en");
      expect(
        ingredientConditionLabel(
          {
            kind: "all",
            terms: [
              { kind: "any", terms: [categoryExpression(11), categoryExpression(12)] },
              categoryExpression(31),
            ],
          },
          tags,
        ),
      ).toBe("(Fruit or Flower) and Stellar");
    } finally {
      overwriteGetLocale(original);
    }
  });

  it("does not mutate tag membership or recipes while building indexes", () => {
    const { input } = ingredientsFixture();
    const before =
      JSON.stringify([...input.ingredientTagSource.tagIdsByItemId]) + JSON.stringify(input.dishes);
    buildIngredientsData(input);
    expect(
      JSON.stringify([...input.ingredientTagSource.tagIdsByItemId]) + JSON.stringify(input.dishes),
    ).toBe(before);
  });
});
