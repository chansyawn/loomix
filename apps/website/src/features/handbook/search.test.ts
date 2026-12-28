import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { expect, test } from "vite-plus/test";
import { activityLocation } from "./location";
import { guideLocation } from "./life-guide/location";
import { dropLocation, treeLocation } from "./activities/gathering/location";
import { hangoutRewardLocation } from "./activities/hangouts/location";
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
  expect(router.buildLocation(dropLocation("mining", 30128)).href).toBe(
    "/handbook?activity=mining&drop=30128",
  );
  expect(router.buildLocation(treeLocation(50270)).href).toBe(
    "/handbook?activity=felling#tree-50270",
  );
  expect(router.buildLocation(dropLocation("felling", 30104)).href).toBe(
    "/handbook?activity=felling&drop=30104",
  );
  const loss = hangoutRewardLocation(
    { outcome: "lose", activities: ["fish", "insect", "beach"], quantity: 5, probability: 1 / 12 },
    30128,
  );
  expect(router.buildLocation(loss).href).toBe("/handbook?activity=hangouts#lose-30128");
  const treasure = hangoutRewardLocation({ outcome: "participate", quantity: 1 }, 22035);
  expect(router.buildLocation(treasure).href).toBe("/handbook?activity=hangouts#treasure");
  expect(router.buildLocation(guideLocation(15)).href).toBe("/handbook?view=guide&page=15");
  expect(router.buildLocation(guideLocation(13, "touch")).href).toBe(
    "/handbook?view=guide&page=13&input=touch",
  );
  const search = {
    activity: "mining",
    source: 39001,
    item: 30130,
    drop: 30104,
    page: 15,
    category: 1,
    input: "touch",
    q: "镐斧",
  };
  expect(handbookSearchSchema.parse(search)).toEqual({
    ...handbookSearchSchema.parse({}),
    activity: "mining",
    drop: 30104,
    q: "镐斧",
  });
  expect(handbookSearchSchema.parse({ ...search, activity: "felling" }).drop).toBe(30104);
  expect(handbookSearchSchema.parse({ ...search, activity: "felling", drop: -1 }).drop).toBeNull();
  expect(handbookSearchSchema.parse({ ...search, view: "guide" })).toMatchObject({
    page: 15,
    activity: null,
    drop: null,
    input: "touch",
    q: "镐斧",
  });
  expect(
    handbookSearchSchema.parse({ activity: "unknown", item: 1, source: 2, view: "old" }),
  ).toEqual(handbookSearchSchema.parse({}));
});

test("掉落筛选只属于砍树和敲矿，切到指南时只保留分页", () => {
  for (const activity of ["hangouts", "digging", "abilities", null])
    expect(handbookSearchSchema.parse({ activity, drop: 30104 }).drop).toBeNull();
  expect(handbookSearchSchema.parse({ view: "guide", page: 6004, drop: 30104 })).toMatchObject({
    page: 6004,
    drop: null,
  });
});

test("镐斧指南的砍树和敲矿分页分别关联，避免同名篇目误跳", () => {
  expect(relatedActivities(13)).toEqual(["felling"]);
  expect(relatedActivities(15)).toEqual(["mining"]);
  expect(relatedActivities(908)).toEqual(["mining"]);
  expect(relatedActivities(14)).toEqual([]);
});
