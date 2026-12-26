import { expect, test } from "vite-plus/test";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  defaultParseSearch,
  defaultStringifySearch,
} from "@tanstack/react-router";
import {
  omnidexTabSearch,
  omnidexSearchForTag,
  omnidexSearchSchema,
  omnidexSearchMiddleware,
  emptyQuery,
} from "./search";
import { omnidexTab } from "../list-navigation";

test("万象收藏页签沿用奖励地址，只有在奖励间切换时保留关键词", () => {
  const items = omnidexSearchSchema.parse({ q: "白金龟", kinds: ["creature"] });
  expect(omnidexTab(items)).toBe("items");
  const collections = omnidexTabSearch("collections", items);
  expect(collections).toEqual(omnidexSearchSchema.parse({ view: "rewards" }));
  expect(omnidexTab(collections)).toBe("collections");
  const categories = omnidexTabSearch("categories", {
    ...collections,
    memberKinds: ["creature"],
    themeSeasons: ["1"],
    q: "万象礼券",
  });
  expect(categories).toEqual(
    omnidexSearchSchema.parse({
      view: "rewards",
      scope: "categories",
      categories: ["season-1"],
      q: "万象礼券",
    }),
  );
  expect(omnidexTab(categories)).toBe("categories");
  expect(omnidexTabSearch("collections", { ...categories, categories: ["aquatic"] })).toEqual({
    ...collections,
    q: "万象礼券",
  });
  expect(omnidexTabSearch("items", categories)).toEqual({ ...emptyQuery(), themeSeasons: ["1"] });
});

test("全部物品、集齐奖励和数量奖励双向保留奇季，混合类别不带入其他页签", () => {
  const items = omnidexSearchSchema.parse({ themeSeasons: ["2", "1"] });
  const collections = omnidexTabSearch("collections", items);
  const categories = omnidexTabSearch("categories", items);
  expect(collections.themeSeasons).toEqual(items.themeSeasons);
  expect(categories.categories).toEqual(["season-2", "season-1"]);
  expect(omnidexTabSearch("collections", categories)).toEqual(collections);
  expect(omnidexTabSearch("items", collections)).toEqual(items);
  const mixed = { ...categories, categories: ["season-2", "aquatic"] };
  expect(omnidexTabSearch("items", mixed)).toEqual(emptyQuery());
  expect(omnidexTabSearch("collections", mixed).themeSeasons).toEqual([]);
});

test("标签只接受正安全整数的十进制字符串并去重，非法模式回退 AND", () => {
  const search = omnidexSearchSchema.parse({
    tags: ["11", "0", "-1", "1.2", "1e2", "01", "", "9007199254740992", "11", "12"],
    tagMode: "invalid",
  });
  expect(search.tags).toEqual(["11", "12"]);
  expect(search.tagMode).toBe("and");
  for (const tags of [null, 11, "11", [11]])
    expect(omnidexSearchSchema.parse({ tags }).tags).toEqual([]);
});

test("类别按稳定键去重并过滤无效值", () => {
  expect(
    omnidexSearchSchema.parse({ kinds: ["clothing", "clothing", "furniture", "unknown"] }).kinds,
  ).toEqual(["clothing", "furniture"]);
});
test("同组出现非字符串时保留有效类别、标签和稀有度", () => {
  expect(
    omnidexSearchSchema.parse({
      kinds: ["plant", false, "plant", "dish"],
      tags: [null, "12", 13, "11"],
      rarities: ["1", {}, "2"],
    }),
  ).toMatchObject({ kinds: ["plant", "dish"], tags: ["12", "11"], rarities: ["1", "2"] });
});
test("从友邻进入全部页只携带单标签，不继承已有查询", async () => {
  const root = createRootRoute();
  const all = createRoute({
    getParentRoute: () => root,
    path: "/omnidex",
    validateSearch: omnidexSearchSchema,
    search: { middlewares: [omnidexSearchMiddleware] },
  });
  const neighbor = createRoute({ getParentRoute: () => root, path: "/neighbors/$id" });
  const router = createRouter({
    routeTree: root.addChildren([all, neighbor]),
    history: createMemoryHistory({
      initialEntries: [
        `/neighbors/1${defaultStringifySearch({ items: { q: "旧搜索", tagMode: "or", tags: ["12"] }, layout: "table" })}`,
      ],
    }),
  });
  await router.load();
  const location = router.buildLocation({ to: "/omnidex", search: omnidexSearchForTag(11) });
  expect(defaultParseSearch(location.searchStr)).toEqual({ tags: ["11"] });
  expect(omnidexSearchSchema.parse(defaultParseSearch(location.searchStr))).toEqual({
    ...emptyQuery(),
    tags: ["11"],
  });
});
