import { createMemoryHistory, createRootRoute, createRouter } from "@tanstack/react-router";
import { expect, test } from "vite-plus/test";
import { searchLocation } from "./location";

function from(href: string) {
  const history = createMemoryHistory({ initialEntries: [href] });
  return createRouter({ history, routeTree: createRootRoute() }).parseLocation(history.location);
}

test("从友邻列表搜索保留来源，跨域时使用目标领域的返回入口", () => {
  const origin = from("/neighbors?q=Manna");
  expect(searchLocation({ kind: "neighbor", id: 1, name: "蛮蛮" }, origin)).toMatchObject({
    to: "/neighbors/$id",
    params: { id: "1" },
    state: { neighborsOrigin: { href: origin.href, index: 0 } },
  });
  expect(
    searchLocation({ kind: "item", itemKind: "furniture", id: 1, name: "桌子" }, origin),
  ).toMatchObject({
    to: "/catalog/$id",
    state: { omnidexOrigin: undefined },
  });
});

test("配方、花卉系列和星海区域保留精确落点", () => {
  const origin = from("/");
  expect(searchLocation({ kind: "recipe", id: 42, name: "食谱" }, origin)).toMatchObject({
    to: "/catalog/$id",
    params: { id: "42" },
    hash: "dish-recipe",
  });
  expect(searchLocation({ kind: "flowerSeries", id: 42, name: "花卉" }, origin)).toEqual({
    to: "/flowers",
    search: { series: 42 },
  });
  expect(searchLocation({ kind: "region", id: 42, name: "星区" }, origin)).toEqual({
    to: "/starsea",
    search: { region: 42 },
  });
});
