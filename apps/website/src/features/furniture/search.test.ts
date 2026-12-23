import { expect, test } from "vite-plus/test";
import { emptyQuery, furnitureSearchSchema as schema } from "./search";
test("家具按字段保留有效标识并去重", () => {
  expect(
    schema.parse({
      view: "bad",
      sort: "unknown",
      categories: ["205", "未知", "205"],
      types: ["9"],
      colors: ["20024", null, "", 1, "20024", "20005"],
      materialTagIds: ["31002", "木制"],
      rarities: ["0", "9", null, "__missing", "0", 2],
      sets: ["123", "__ungrouped"],
    }),
  ).toEqual({
    ...emptyQuery(),
    view: "items",
    layout: "grid",
    categories: ["205"],
    colors: ["20024", "20005"],
    materialTagIds: ["31002"],
    rarities: ["0", "__missing"],
    sets: ["123", "__ungrouped"],
  });
});
test("套组忽略单品筛选", () => {
  expect(schema.parse({ view: "sets", rarities: ["2", false, "3"], colors: ["20024"] })).toEqual({
    ...emptyQuery(),
    view: "sets",
    layout: "grid",
    rarities: ["2", "3"],
  });
});
