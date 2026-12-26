import { defaultParseSearch, defaultStringifySearch } from "@tanstack/react-router";
import { expect, test } from "vite-plus/test";
import {
  resolveStarseaSearch,
  starseaFilterCount,
  starseaSearchDefaults,
  starseaSearchSchema,
  updateStarseaSearch,
} from "./search";

test("星海无布局参数时展示地图，卡片和表格由链接指定", () => {
  const query = defaultParseSearch("?region=1&scope=encounter");
  expect(starseaSearchSchema.parse(query)).toMatchObject({ ...query, layout: "map" });
  for (const layout of ["grid", "table"]) {
    expect(starseaSearchSchema.parse({ ...query, layout }).layout).toBe(layout);
  }
});

test("星海的名称查询、区域和排序可通过 URL 还原", () => {
  const regions = [
    { id: 1, galaxyName: "禾夏" },
    { id: 2, galaxyName: "禾夏" },
  ];
  for (const region of regions) {
    for (const q of ["xing yu", "123"]) {
      const search = {
        scope: "exploration",
        q,
        region: region.id,
        sort: "name-desc",
      };
      const parsed = starseaSearchSchema.parse(defaultParseSearch(defaultStringifySearch(search)));
      expect(resolveStarseaSearch({ regions, islets: [] }, parsed)).toEqual({
        ...search,
        themeSeasons: [],
        resource: null,
        time: "",
        layout: "map",
      });
    }
  }
});

test("区域查找链接保留指定昼夜，未知时段回到全天", () => {
  for (const time of ["day", "night"]) {
    const query = defaultParseSearch(`?region=1&resource=38&time=${time}`);
    const resolved = starseaSearchSchema.parse(query);
    expect(resolved).toMatchObject({ region: 1, resource: 38, time });
    expect(starseaFilterCount(resolved)).toBe(3);
  }
  expect(starseaSearchSchema.parse({ time: "unknown" })).toEqual(starseaSearchDefaults);
});

test("无效或未知区域回到全部，保留合法关键词和排序", () => {
  const regions = [{ id: 1 }];
  for (const query of ["?region=-1", "?region=2", "?region=invalid", "?region=1.5"]) {
    const search = starseaSearchSchema.parse(defaultParseSearch(`${query}&q=xy&sort=name-asc`));
    expect(resolveStarseaSearch({ regions, islets: [] }, search)).toEqual({
      ...starseaSearchDefaults,
      q: "xy",
      sort: "name-asc",
      region: null,
    });
  }
  expect(starseaSearchSchema.parse({ layout: "invalid" })).toEqual(starseaSearchDefaults);
  expect(starseaSearchSchema.parse(defaultParseSearch("?q=123"))).toEqual({
    ...starseaSearchDefaults,
    q: "123",
  });
});

test("从区域刷新回链恢复资源筛选，无效类别只清除资源筛选", () => {
  const data = {
    regions: [{ id: 1 }],
    islets: [{ id: 28, regions: [{ id: 1, resources: { categories: [{ id: 37 }] } }] }],
  };
  const resolve = (resource: string) =>
    resolveStarseaSearch(
      data,
      starseaSearchSchema.parse(defaultParseSearch(`?region=1&resource=${resource}&layout=grid`)),
    );
  expect(resolve("37")).toMatchObject({ region: 1, resource: 37, layout: "grid" });
  for (const invalid of ["-1", "37.5", "38", "river"]) {
    expect(resolve(invalid)).toMatchObject({ region: 1, resource: null, layout: "grid" });
  }
});

test("星屿定位独立于区域筛选，切换视图保留定位，更改筛选时清除", () => {
  const data = { regions: [{ id: 1 }, { id: 2 }], islets: [{ id: 28, regions: [{ id: 2 }] }] };
  const search = starseaSearchSchema.parse(defaultParseSearch("?mapRegion=2&islet=28&q=铁矿石"));
  expect(resolveStarseaSearch(data, search)).toMatchObject({
    region: null,
    mapRegion: 2,
    islet: 28,
  });
  expect(updateStarseaSearch(search, { layout: "table" })).toMatchObject({
    mapRegion: 2,
    islet: 28,
  });
  for (const patch of [
    { q: "" },
    { region: 1 },
    { scope: "exploration" },
    { resource: 37 },
    { time: "night" },
  ] as const) {
    const next = updateStarseaSearch(search, patch);
    expect(next.islet).toBeUndefined();
    expect(next.mapRegion).toBeUndefined();
  }
  const other = resolveStarseaSearch(data, { ...search, region: 1 });
  expect(other.mapRegion).toBeUndefined();
  expect(other.islet).toBeUndefined();
  expect(resolveStarseaSearch(data, { ...search, mapRegion: 3 }).mapRegion).toBeUndefined();
  expect(resolveStarseaSearch(data, { ...search, islet: 999 }).islet).toBeUndefined();
  expect(starseaSearchSchema.parse({ islet: -1 }).islet).toBeUndefined();
});
