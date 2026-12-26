import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { expect, test } from "vite-plus/test";
import { activityLocation, guideLocation, relatedLocation } from "./location";
import { handbookSearchMiddleware, handbookSearchSchema } from "./search";
import { relatedActivities } from "./activities/model";

test("手册地址省略默认页签，切换页签时清理另一页的定位参数", () => {
  const root = createRootRoute();
  const routeTree = root.addChildren([
    createRoute({
      getParentRoute: () => root,
      path: "/handbook",
      validateSearch: handbookSearchSchema,
      search: { middlewares: [handbookSearchMiddleware] },
    }),
  ]);
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: ["/handbook"] }),
  });
  expect(
    router.buildLocation({ to: "/handbook", search: handbookSearchSchema.parse({}) }).href,
  ).toBe("/handbook");
  expect(router.buildLocation(activityLocation("mining")).href).toBe("/handbook?activity=mining");
  expect(router.buildLocation(activityLocation("digging", { source: 22 })).href).toBe(
    "/handbook?activity=digging&source=22",
  );
  expect(router.buildLocation(guideLocation(15)).href).toBe("/handbook?view=guide&page=15");
  const search = {
    activity: "mining",
    source: 39001,
    item: 30130,
    page: 15,
    category: 1,
    q: "镐斧",
  };
  expect(handbookSearchSchema.parse(search)).toMatchObject({
    page: null,
    category: null,
    item: 30130,
  });
  expect(handbookSearchSchema.parse({ ...search, view: "guide" })).toMatchObject({
    page: 15,
    activity: null,
    source: null,
    item: null,
    q: "镐斧",
  });
  expect(
    handbookSearchSchema.parse({ activity: "unknown", item: 1, source: 2, view: "old" }),
  ).toEqual(handbookSearchSchema.parse({}));
});

test("手册关联链接沿用搜索词和手动选择的操作方式，只定位新内容", () => {
  const guide = handbookSearchSchema.parse({ view: "guide", page: 15, input: "touch", q: "镐斧" });
  const mining = relatedLocation(activityLocation("mining")).search(guide);
  expect(mining).toEqual({ activity: "mining", input: "touch", q: "镐斧" });
  expect(relatedLocation(guideLocation(15)).search(mining)).toEqual({
    view: "guide",
    page: 15,
    input: "touch",
    q: "镐斧",
  });
});

test("镐斧指南的砍树和敲矿分页分别关联，避免同名篇目误跳", () => {
  expect(relatedActivities(13)).toEqual(["felling"]);
  expect(relatedActivities(15)).toEqual(["mining"]);
  expect(relatedActivities(908)).toEqual(["mining"]);
  expect(relatedActivities(14)).toEqual([]);
});
