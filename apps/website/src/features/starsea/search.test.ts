import { defaultParseSearch, defaultStringifySearch } from "@tanstack/react-router";
import { expect, test } from "vite-plus/test";
import {
  resolveStarseaSearch,
  starseaSearchDefaults,
  starseaSearchSchema,
  updateStarseaSearch,
} from "./search";
import { starseaLayout } from "./preferences";
import { layouts, shouldResetListScroll } from "@/features/wiki-pages/list-page/layout";

test("星海默认展示地图，分享链接不覆盖独立的布局偏好", () => {
  expect(starseaLayout.getSnapshot()).toBe("map");
  const query = defaultParseSearch("?region=1&layout=map&scope=encounter");
  starseaLayout.set("table");
  try {
    expect(starseaSearchSchema.parse(query)).toMatchObject(query);
    expect(layouts.omnidex.getSnapshot()).toBe("grid");
    expect(starseaSearchSchema.parse({ layout: "grid" }).layout).toBe("grid");
    expect(starseaLayout.getSnapshot()).toBe("table");
    expect(shouldResetListScroll(starseaLayout)).toBe(false);
    expect(shouldResetListScroll(starseaLayout, "map")).toBe(true);
  } finally {
    starseaLayout.reset();
  }
  expect(starseaLayout.getSnapshot()).toBe("map");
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
      expect(resolveStarseaSearch(regions, parsed)).toEqual(search);
    }
  }
});

test("无效或未知区域回到全部，保留合法关键词和排序", () => {
  const regions = [{ id: 1 }];
  for (const query of ["?region=-1", "?region=2", "?region=invalid", "?region=1.5"]) {
    const search = starseaSearchSchema.parse(defaultParseSearch(`${query}&q=xy&sort=name-asc`));
    expect(resolveStarseaSearch(regions, search)).toEqual({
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

test("星屿定位独立于区域筛选，切换视图保留定位，更改筛选时清除", () => {
  const regions = [{ id: 1 }, { id: 2 }];
  const search = starseaSearchSchema.parse(
    defaultParseSearch("?layout=map&mapRegion=2&islet=28&q=铁矿石"),
  );
  expect(resolveStarseaSearch(regions, search)).toMatchObject({
    region: null,
    mapRegion: 2,
    islet: 28,
  });
  expect(updateStarseaSearch(search, { layout: "table" })).toMatchObject({
    mapRegion: 2,
    islet: 28,
  });
  for (const patch of [{ q: "" }, { region: 1 }, { scope: "exploration" }] as const) {
    const next = updateStarseaSearch(search, patch);
    expect(next.islet).toBeUndefined();
    expect(next.mapRegion).toBeUndefined();
  }
  expect(resolveStarseaSearch(regions, { ...search, region: 1 }).mapRegion).toBeUndefined();
  expect(resolveStarseaSearch(regions, { ...search, mapRegion: 3 }).mapRegion).toBeUndefined();
  expect(starseaSearchSchema.parse({ islet: -1 }).islet).toBeUndefined();
});
