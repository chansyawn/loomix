import { createMemoryHistory, createRootRoute, createRouter } from "@tanstack/react-router";
import { expect, test } from "vite-plus/test";
import { searchLocation } from "./location";

function from(href: string) {
  const history = createMemoryHistory({ initialEntries: [href] });
  return createRouter({ history, routeTree: createRootRoute() }).parseLocation(history.location);
}

test("印花搜索定位所属组的单款，保留星球建设列表来源", () => {
  const origin = from("/construction?view=decalGroups");
  const target = {
    kind: "decal",
    id: 26,
    groupId: 1,
    name: "随秋之叶印花",
    unlockItemId: null,
  } as const;
  expect(searchLocation(target, origin)).toMatchObject({
    to: "/construction/$kind/$id",
    params: { kind: "decal-group", id: "1" },
    hash: "decal-26",
    state: { listOrigin: { href: origin.href, index: 0 } },
  });
  expect(searchLocation({ ...target, unlockItemId: 100 }, origin)).toMatchObject({
    to: "/omnidex/$id",
    params: { id: "100" },
    hash: "decal-26",
  });
});

test("从友邻列表搜索跨详情保留来源", () => {
  const origin = from("/neighbors?q=Manna");
  expect(searchLocation({ kind: "neighbor", id: 1, name: "蛮蛮" }, origin)).toMatchObject({
    to: "/neighbors/$id",
    params: { id: "1" },
    state: { listOrigin: { href: origin.href, index: 0 } },
  });
  expect(
    searchLocation({ kind: "item", itemKind: "furniture", id: 1, name: "桌子" }, origin),
  ).toMatchObject({
    to: "/omnidex/$id",
    state: { listOrigin: { href: origin.href, index: 0 } },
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
    state: { listOrigin: { href: origin.href, index: 0 } },
  });
});

test("房屋图纸跳转友邻房屋并保留图鉴来源", () => {
  const origin = from("/omnidex");
  expect(
    searchLocation({ kind: "blueprint", id: 21, neighborId: 42, name: "小屋图纸" }, origin),
  ).toMatchObject({
    to: "/neighbors/$id",
    params: { id: "42" },
    hash: "house",
    state: { listOrigin: { href: origin.href, index: 0 } },
  });
});
