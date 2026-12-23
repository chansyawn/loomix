import { createMemoryHistory, createRootRoute, createRouter } from "@tanstack/react-router";
import { expect, test } from "vite-plus/test";
import { listPath, listOrigin, listReturnLocation } from "./list-origin";

function setup(href: string) {
  const history = createMemoryHistory({ initialEntries: [href] }),
    router = createRouter({ history, routeTree: createRootRoute() });
  return { history, location: () => router.parseLocation(history.location) };
}
test.each([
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
