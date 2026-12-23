import { expect, test } from "vite-plus/test";
import { emptyQuery, plantsSearchSchema as schema } from "./search";
test("按字段校验并保留有效选项", () => {
  expect(
    schema.parse({
      q: [],
      sort: "toString",
      categories: ["301", "未见分类", "301"],
      galaxies: ["1751027780", "1751027780", false],
      harvestCounts: ["2", "-1", "02", "__missing", 3],
      rarities: ["0", "9", "__missing", "0"],
    }),
  ).toEqual({
    view: "items",
    layout: "grid",
    ...emptyQuery(),
    categories: ["301"],
    galaxies: ["1751027780"],
    harvestCounts: ["2", "__missing"],
    rarities: ["0", "__missing"],
  });
});
test("系列丢弃单品专属条件", () => {
  expect(
    schema.parse({
      view: "series",
      q: "春",
      rarities: ["1"],
      categories: ["301"],
      galaxies: ["1"],
      sort: "harvestCount-asc",
    }),
  ).toEqual({ view: "series", layout: "grid", ...emptyQuery(), q: "春", rarities: ["1"] });
});
test("种子和植株分别校验可用字段", () => {
  expect(
    schema.parse({
      view: "seeds",
      categories: ["301"],
      sort: "rarity-desc",
      series: ["95000"],
      harvestCounts: ["3", "-1", "__missing"],
    }),
  ).toEqual({
    ...emptyQuery(),
    view: "seeds",
    layout: "grid",
    series: ["95000"],
    harvestCounts: ["3", "__missing"],
  });
  expect(
    schema.parse({
      view: "stocks",
      categories: ["flowerPlant", "growthStage", "302", "flowerPlant"],
      rarities: ["2"],
    }),
  ).toEqual({
    ...emptyQuery(),
    view: "stocks",
    layout: "grid",
    categories: ["flowerPlant", "growthStage"],
  });
});
