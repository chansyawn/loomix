import { describe, expect, it } from "vite-plus/test";
import { emptyQuery, plantsSearchSchema, updateViewQuery } from "./search";

describe("plant URL state", () => {
  it("restores defaults for missing or malformed view objects", () => {
    const defaults = {
      view: "items",
      items: emptyQuery(),
      series: emptyQuery(),
      seeds: emptyQuery(),
      stocks: emptyQuery(),
    };
    expect(plantsSearchSchema.parse({})).toEqual(defaults);
    for (const value of [null, [], "invalid", 42, true])
      expect(
        plantsSearchSchema.parse({
          view: "invalid",
          items: value,
          series: value,
          seeds: value,
          stocks: value,
        }),
      ).toEqual(defaults);
  });

  it("normalizes malformed values while preserving dynamic filter choices", () => {
    expect(
      plantsSearchSchema.parse({
        items: {
          q: 12,
          sort: "toString",
          categories: ["301", "未见分类", "301"],
          galaxies: ["1751027780", "1751027780", false],
          harvestCounts: ["2", "-1", "02", "__missing", 3],
          qualities: ["0", "9", "__missing", "0"],
        },
        series: {
          qualities: ["4", "invalid"],
          galaxies: ["1751027780"],
          flowerColors: ["20024", "20024", 3],
        },
        seeds: {
          sort: "quality-desc",
          categories: ["301"],
          series: ["95000"],
          harvestCounts: ["3", "-1", "__missing"],
        },
        stocks: {
          categories: ["flowerPlant", "growthStage", "302", "flowerPlant"],
          qualities: ["3"],
        },
      }),
    ).toEqual({
      view: "items",
      stocks: { ...emptyQuery(), categories: ["flowerPlant", "growthStage"] },
      items: {
        ...emptyQuery(),
        categories: ["301"],
        galaxies: ["1751027780"],
        harvestCounts: ["2", "__missing"],
        qualities: ["0", "__missing"],
      },
      series: { ...emptyQuery(), qualities: ["4"], flowerColors: ["20024"] },
      seeds: {
        ...emptyQuery(),
        series: ["95000"],
        harvestCounts: ["3", "__missing"],
      },
    });
  });

  it("keeps independent view state and drops unsupported filters", () => {
    const search = plantsSearchSchema.parse({
      view: "series",
      items: { q: "花", galaxies: ["1751027780"] },
      series: { q: "春", qualities: ["1"], categories: ["301"] },
      seeds: { q: "种子", qualities: ["2"] },
    });
    expect(search.series).toEqual({ ...emptyQuery(), q: "春", qualities: ["1"] });
    expect(search.seeds).toEqual({
      ...emptyQuery(),
      q: "种子",
    });
    const updated = updateViewQuery(search, { q: "星屿" });
    expect(updated.series.q).toBe("星屿");
    expect(updated.items).toEqual(search.items);
    expect(updated.seeds).toEqual(search.seeds);
    expect(plantsSearchSchema.parse(JSON.parse(JSON.stringify(updated)))).toEqual(updated);
  });

  it("updates the seed view without changing the other views", () => {
    const search = plantsSearchSchema.parse({ view: "seeds", seeds: { q: "番茄" } });
    const updated = updateViewQuery(search, { harvestCounts: ["3"] });
    expect(updated.seeds).toMatchObject({ q: "番茄", harvestCounts: ["3"] });
    expect(updated.items).toEqual(search.items);
    expect(updated.series).toEqual(search.series);
  });
});
