import { describe, expect, it } from "vite-plus/test";
import { compactDishesSearch, emptyQuery, dishesSearchSchema, updateViewQuery } from "./search";
import { emptyIngredientsQuery } from "./ingredients/search";

describe("dish URL state", () => {
  it("restores defaults for missing and malformed view objects", () => {
    const defaults = {
      view: "items",
      items: emptyQuery(),
      series: emptyQuery(),
      ingredients: emptyIngredientsQuery(),
    };
    expect(dishesSearchSchema.parse({})).toEqual(defaults);
    for (const value of [null, [], "invalid", 42, true])
      expect(dishesSearchSchema.parse({ view: "invalid", items: value, series: value })).toEqual(
        defaults,
      );
  });

  it("normalizes malformed filters while preserving dynamic choices", () => {
    expect(
      dishesSearchSchema.parse({
        items: {
          q: 12,
          sort: "toString",
          difficulties: ["1", "未知", "1"],
          difficultyRequirements: ["level-5", "level-5", false],
          tastes: ["sweet", "salty", "sweet"],
          galaxyFlavors: ["1829417119", false],
          cookwares: "bad",
          effects: ["1", "1"],
          rarities: ["0", "9", "__missing", "0"],
          series: ["100", "100", false],
          ingredientCategories: ["50015", "50015", "01", "-1", "1e2"],
        },
        series: { rarities: ["4", "invalid"], effects: ["ignored"] },
      }),
    ).toEqual({
      view: "items",
      ingredients: emptyIngredientsQuery(),
      items: {
        ...emptyQuery(),
        difficulties: ["1"],
        difficultyRequirements: ["level-5"],
        tastes: ["sweet", "salty"],
        galaxyFlavors: ["1829417119"],
        effects: ["1"],
        rarities: ["0", "__missing"],
        series: ["100"],
        ingredientCategories: ["50015"],
      },
      series: { ...emptyQuery(), rarities: ["4"] },
    });
  });

  it("keeps independent view state and drops filters unsupported by series", () => {
    const search = dishesSearchSchema.parse({
      view: "series",
      items: { q: "烤鱼", cookwares: ["1"] },
      series: {
        q: "星露",
        rarities: ["1"],
        effects: ["ignored"],
        tastes: ["ignored"],
        difficultyRequirements: ["ignored"],
      },
    });
    expect(search.series).toEqual({ ...emptyQuery(), q: "星露", rarities: ["1"] });
    const updated = updateViewQuery(search, { q: "蒸鱼" });
    expect(updated.series.q).toBe("蒸鱼");
    expect(updated.items).toEqual(search.items);
    expect(dishesSearchSchema.parse(JSON.parse(JSON.stringify(updated)))).toEqual(updated);
  });

  it("compacts ingredient tag filters and omits empty selections", () => {
    const selected = dishesSearchSchema.parse({
      items: { ingredientCategories: ["50015", "50017"], ingredientColors: ["50020"] },
    });
    expect(compactDishesSearch(selected)).toEqual({
      items: { ingredientCategories: ["50015", "50017"], ingredientColors: ["50020"] },
    });
    expect(compactDishesSearch(dishesSearchSchema.parse({}))).toEqual({});
  });
});
it("力气区间独立往返，系列忽略单品排序和范围", () => {
  const items = { minStrength: 0, maxStrength: 50, sort: "strength-asc" } as const;
  expect(compactDishesSearch({ items, series: items })).toEqual({ items });
  expect(
    compactDishesSearch({ items: { minStrength: -2, maxStrength: 2.5, effects: ["strength-5"] } }),
  ).toEqual({});
});
