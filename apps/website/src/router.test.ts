import { createMemoryHistory, defaultParseSearch } from "@tanstack/react-router";
import { expect, test } from "vite-plus/test";
import { listOrigin } from "./features/entry-relations/list-origin";
import { fertilizerSearchFor } from "./features/fertilizer/search";
import type { DyeingSearch } from "./features/hair-dyeing/search";
import { resolveSiteNavigation } from "./features/site-shell/navigation";
import { pageLocation } from "./features/site-shell/page-location";
import { toolNavigation } from "./features/wiki-pages/tool-navigation";
import { getRouter } from "./router";

function routerAt(path: string) {
  const router = getRouter();
  router.update({ history: createMemoryHistory({ initialEntries: [path] }) });
  return router;
}

test("从列表进入详情再切换栏目时，导航和返回来源跟随当前显示的页面", () => {
  const router = routerAt("/plants?view=seeds&layout=table");
  const list = router.state.location;
  router.history.push("/omnidex/30212", { listOrigin: listOrigin(list) });
  const detail = router.parseLocation(router.history.location);
  const entering = {
    ...router.state,
    resolvedLocation: list,
    location: detail,
    matches: router.matchRoutes(list.pathname, list.search),
  };
  expect(resolveSiteNavigation(entering, true).activePath).toBe("/plants");
  expect(listOrigin(pageLocation(entering))).toEqual(listOrigin(list));

  const matches = router.matchRoutes(detail.pathname, detail.search);
  expect(pageLocation({ ...entering, matches })).toBe(detail);
  const leaving = {
    ...router.state,
    resolvedLocation: detail,
    location: router.buildLocation({ to: "/furniture" }),
    matches,
  };
  expect(resolveSiteNavigation(leaving, true).activePath).toBe("/plants");
  expect(listOrigin(pageLocation(leaving))).toEqual(listOrigin(list));
});

test.each([
  ["/plants?view=seeds&layout=old&legacy=1&rarities=%5B%222%22%5D", { view: "seeds" }],
  ["/omnidex?kinds=%5B%22plant%22%2Cfalse%5D&extra=old", { kinds: ["plant"] }],
  ["/fertilizer?itemId=30128&level=-1", {}],
  ["/hair-dyeing?view=color&recipe=3&flowers=%5B%5D", {}],
  ["/flowers?series=12&target=-1&old=1", { series: 12 }],
] as const)("直达 %s 时只接受当前路由和页签的参数", (path, expected) => {
  const router = routerAt(path);
  const location = router.buildLocation({ to: ".", search: true, _includeValidateSearch: true });
  expect(defaultParseSearch(location.searchStr)).toEqual(expected);
});

test("工具链接省略默认值，连续修改只替换当前记录并保留滚动位置", () => {
  const router = routerAt("/plants?q=old");
  const fertilizer = fertilizerSearchFor(
    [
      { itemId: 30031, count: 2 },
      { itemId: 30050, count: 1 },
    ],
    0,
  );
  const dyeing: DyeingSearch = { view: "flower", flowers: [50199, 50197] };
  expect(
    router.buildLocation({ to: "/fertilizer", search: fertilizerSearchFor([]) }).searchStr,
  ).toBe("");
  expect(
    router.buildLocation({ to: "/hair-dyeing", search: { view: "color", flowers: [] } }).searchStr,
  ).toBe("");
  const blend = router.buildLocation({ to: "/fertilizer", ...toolNavigation(fertilizer) });
  expect(defaultParseSearch(blend.searchStr)).toEqual(fertilizer);
  const colors = router.buildLocation({ to: "/hair-dyeing", ...toolNavigation(dyeing) });
  expect(defaultParseSearch(colors.searchStr)).toEqual(dyeing);
  expect(toolNavigation(dyeing)).toMatchObject({ replace: true, resetScroll: false });
});
