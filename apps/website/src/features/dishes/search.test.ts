import { expect, test } from "vite-plus/test";
import { emptyQuery, dishesSearchSchema as schema } from "./search";

test("奇季筛选仅适用于食材页签", () => {
  const themeSeasons = ["1", "1", "无效"];
  expect(schema.parse({ view: "ingredients", themeSeasons }).themeSeasons).toEqual(["1"]);
  expect(schema.parse({ view: "items", themeSeasons }).themeSeasons).toEqual([]);
  expect(schema.parse({ view: "series", themeSeasons }).themeSeasons).toEqual([]);
});
test("按字段校验并保留有效选项", () => {
  expect(
    schema.parse({
      q: [],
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
    }),
  ).toEqual({
    view: "items",
    layout: "grid",
    ...emptyQuery(),
    difficulties: ["1"],
    difficultyRequirements: ["level-5"],
    tastes: ["sweet", "salty"],
    galaxyFlavors: ["1829417119"],
    effects: ["1"],
    rarities: ["0", "__missing"],
    series: ["100"],
    ingredientCategories: ["50015"],
  });
});
test("系列丢弃单品专属条件", () => {
  expect(
    schema.parse({
      view: "series",
      q: "春",
      rarities: ["1"],
      effects: ["1"],
      minStrength: 0,
      sort: "strength-asc",
    }),
  ).toEqual({ view: "series", layout: "grid", ...emptyQuery(), q: "春", rarities: ["1"] });
});
test("忽略非法力气范围和效果", () => {
  expect(schema.parse({ minStrength: -2, maxStrength: 2.5, effects: ["strength-5"] })).toEqual({
    view: "items",
    layout: "grid",
    ...emptyQuery(),
  });
});
