import { defaultParseSearch, defaultStringifySearch } from "@tanstack/react-router";
import { expect, test } from "vite-plus/test";
import { resolveStarseaSearch, starseaSearchDefaults, starseaSearchSchema } from "./search";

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
