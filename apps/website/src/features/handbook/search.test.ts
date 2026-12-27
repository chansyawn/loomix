import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { expect, test } from "vite-plus/test";
import { activityLocation, relatedLocation } from "./location";
import { guideLocation } from "./life-guide/location";
import { dropLocation, mineLocation, treeLocation } from "./activities/gathering/location";
import { hangoutRewardLocation, treasureLocation } from "./activities/hangouts/location";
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
    search: { strict: true },
    history: createMemoryHistory({ initialEntries: ["/handbook"] }),
  });
  expect(
    router.buildLocation({ to: "/handbook", search: handbookSearchSchema.parse({}) }).href,
  ).toBe("/handbook");
  expect(router.buildLocation(activityLocation("mining")).href).toBe("/handbook?activity=mining");
  expect(router.buildLocation(mineLocation(39005)).href).toBe(
    "/handbook?activity=mining#mine-39005",
  );
  expect(router.buildLocation(treeLocation(50270)).href).toBe(
    "/handbook?activity=felling&tree=50270",
  );
  expect(router.buildLocation(dropLocation("digging", 123)).href).toBe(
    "/handbook?activity=digging#drop-123",
  );
  const loss = hangoutRewardLocation(
    { outcome: "lose", activities: ["fish", "insect", "beach"], quantity: 5, probability: 1 / 12 },
    30128,
  );
  expect(router.buildLocation(loss).href).toBe("/handbook?activity=hangouts#lose-30128");
  const treasure = hangoutRewardLocation({ outcome: "participate", quantity: 1 }, 22035);
  expect(router.buildLocation(treasure).href).toBe("/handbook?activity=hangouts#treasure");
  expect(router.buildLocation(guideLocation(15)).href).toBe("/handbook?view=guide&page=15");
  const search = {
    activity: "mining",
    source: 39001,
    item: 30130,
    tree: 50270,
    page: 15,
    category: 1,
    input: "touch",
    q: "镐斧",
  };
  expect(handbookSearchSchema.parse(search)).toEqual({
    ...handbookSearchSchema.parse({}),
    activity: "mining",
    q: "镐斧",
  });
  expect(handbookSearchSchema.parse({ ...search, activity: "felling" }).tree).toBe(50270);
  expect(handbookSearchSchema.parse({ ...search, activity: "felling", tree: -1 }).tree).toBeNull();
  expect(handbookSearchSchema.parse({ ...search, view: "guide" })).toMatchObject({
    page: 15,
    activity: null,
    tree: null,
    input: "touch",
    q: "镐斧",
  });
  expect(
    handbookSearchSchema.parse({ activity: "unknown", item: 1, source: 2, view: "old" }),
  ).toEqual(handbookSearchSchema.parse({}));
});

test("手册关联链接仅沿用搜索词，操作方式属于生活指南", () => {
  const guide = handbookSearchSchema.parse({ view: "guide", page: 15, input: "touch", q: "镐斧" });
  const mining = relatedLocation(activityLocation("mining")).search(guide);
  expect(mining).toEqual({ activity: "mining", q: "镐斧" });
  expect(relatedLocation(guideLocation(15)).search(mining)).toEqual({
    view: "guide",
    page: 15,
    q: "镐斧",
  });
  const treasure = relatedLocation(treasureLocation());
  expect(treasure.search(guide)).toEqual({ activity: "hangouts", q: "镐斧" });
  expect(treasure.hash).toBe("treasure");
});

test("镐斧指南的砍树和敲矿分页分别关联，避免同名篇目误跳", () => {
  expect(relatedActivities(13)).toEqual(["felling"]);
  expect(relatedActivities(15)).toEqual(["mining"]);
  expect(relatedActivities(908)).toEqual(["mining"]);
  expect(relatedActivities(14)).toEqual([]);
});
