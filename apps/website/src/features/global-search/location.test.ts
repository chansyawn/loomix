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
    to: "/omnidex/$id",
    state: { omnidexOrigin: undefined },
  });
});

test("花卉系列和星海区域分别落到对应筛选", () => {
  const origin = from("/");
  expect(searchLocation({ kind: "flowerSeries", id: 42, name: "花卉" }, origin)).toEqual({
    to: "/flowers",
    search: { series: 42 },
  });
  expect(searchLocation({ kind: "region", id: 42, name: "星区" }, origin)).toEqual({
    to: "/starsea",
    search: { region: 42 },
  });
});

test.each([
  ["inspoCard", "inspo-cards"],
  ["cookingRecipeItem", "cooking-recipe-cards"],
  ["appearanceUnlockCard", "appearance-unlock-cards"],
] as const)("%s 搜索定位到目标物品的章节，并保留列表来源", (cardKind, hash) => {
  const origin = from("/omnidex?q=桌子");
  expect(
    searchLocation({ kind: "card", cardKind, id: 21, targetId: 42, name: "卡片" }, origin),
  ).toMatchObject({
    to: "/omnidex/$id",
    params: { id: "42" },
    hash,
    state: { omnidexOrigin: { href: origin.href, index: 0 } },
  });
});

test("无卡面的外观解锁卡搜索定位到外观概览", () => {
  const origin = from("/omnidex");
  expect(
    searchLocation(
      {
        kind: "card",
        cardKind: "appearanceUnlockCard",
        id: 21,
        targetId: 42,
        name: "外观卡",
        overviewOnly: true,
      },
      origin,
    ),
  ).toMatchObject({ to: "/omnidex/$id", params: { id: "42" }, hash: undefined });
});
