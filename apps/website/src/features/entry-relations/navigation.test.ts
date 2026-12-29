import { createMemoryHistory, createRootRoute, createRouter } from "@tanstack/react-router";
import { expect, test } from "vite-plus/test";
import { listPath, listOrigin, listReturnLocation } from "./list-origin";

function setup(href: string) {
  const history = createMemoryHistory({ initialEntries: [href] }),
    router = createRouter({ history, routeTree: createRootRoute() });
  return { history, location: () => router.parseLocation(history.location) };
}
test.each([
  "shops",
  "omnidex",
  "furniture",
  "clothing",
  "creatures",
  "plants",
  "dishes",
  "miscellaneous",
  "construction",
  "neighbors",
  "starsea",
  "vignettes",
])("%s列表来源跨详情保留，历史返回恢复原筛选", (segment) => {
  const { history, location } = setup(`/${segment}?q=保留筛选&layout=table#results`),
    initial = location(),
    origin = listOrigin(initial);
  history.push("/omnidex/1", { listOrigin: origin });
  expect(location().pathname).toBe("/omnidex/1");
  expect(listOrigin(location())).toEqual(origin);
  history.push("/neighbors/2", { listOrigin: listOrigin(location()) });
  const retained = listOrigin(location())!;
  history.go(retained.index - location().state.__TSR_index);
  expect(location().href).toBe(initial.href);
  expect(location().state.__TSR_key).toBe(initial.state.__TSR_key);
});

test.each([
  ["/handbook?activity=felling&drop=30104", { activity: "felling", drop: 30104 }],
  ["/flowers?series=95100&target=56202", { series: 95100, target: 56202 }],
  ["/hair-dyeing?view=flower&flowers=[50199,50197]", { view: "flower", flowers: [50199, 50197] }],
  ["/fertilizer?level=0&ingredients=[[30031,12]]", { level: 0, ingredients: [[30031, 12]] }],
] as const)("从 %s 连续查看详情后，面包屑保留查询参数和原浏览记录", (href, search) => {
  const { history, location } = setup(href);
  const tool = location();
  history.push("/omnidex/1", { listOrigin: listOrigin(tool) });
  history.push("/omnidex/2#flower-dyeing", { listOrigin: listOrigin(location()) });
  const origin = listOrigin(location())!;
  expect(listReturnLocation(origin)).toEqual({ to: tool.pathname, search, hash: "" });
  history.go(origin.index - location().state.__TSR_index);
  expect(location().state.__TSR_key).toBe(tool.state.__TSR_key);
  expect(location().href).toBe(tool.href);
});

test("直接访问没有来源，拒绝外部地址、详情地址和无效历史索引", () => {
  const { location } = setup("/omnidex/1"),
    current = location();
  expect(listOrigin(current)).toBeUndefined();
  for (const origin of [
    { href: "https://example.com/omnidex", index: 0 },
    { href: "/omnidex/2", index: 0 },
    { href: "/omnidex", index: -1 },
    { href: "/omnidex", index: 999 },
  ])
    expect(
      listOrigin({ ...current, state: { ...current.state, listOrigin: origin } }),
    ).toBeUndefined();
  expect(listPath("/omnidex?q=x")).toBe("/omnidex");
  expect(listPath("/dress-up")).toBeUndefined();
  expect(listPath("/collections/all")).toBeUndefined();
  expect(listReturnLocation(undefined)).toEqual({ to: "/omnidex", search: {}, hash: "" });
  expect(listReturnLocation({ href: "/plants?q=番茄#results", index: 0 })).toEqual({
    to: "/plants",
    search: { q: "番茄" },
    hash: "results",
  });
  expect(listReturnLocation({ href: "/handbook?activity=mining#mine-39001", index: 0 })).toEqual({
    to: "/handbook",
    search: { activity: "mining" },
    hash: "mine-39001",
  });
});

test.each(["/", "/omnidex?q=水壶", "/clothing?view=toolSkins&sort=name-desc"])(
  "工具皮肤详情优先返回 %s 中可用的列表来源",
  (href) => {
    const { history, location } = setup(href);
    const initial = location();
    history.push("/omnidex/52", { listOrigin: listOrigin(initial) });
    const origin = listOrigin(location());
    const fallback = { to: "/clothing", search: { view: "toolSkins" } } as const;
    const result = listReturnLocation(origin, fallback);
    if (href === "/") {
      expect(origin).toBeUndefined();
      expect(result).toEqual({ ...fallback, hash: "" });
    } else {
      expect(origin).toEqual({ href: initial.href, index: initial.state.__TSR_index });
      expect(result).toEqual({ to: initial.pathname, search: initial.search, hash: "" });
      history.go(origin!.index - location().state.__TSR_index);
      expect(location().href).toBe(initial.href);
      expect(location().state.__TSR_key).toBe(initial.state.__TSR_key);
    }
  },
);
