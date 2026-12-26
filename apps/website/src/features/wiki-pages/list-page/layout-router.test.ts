import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  defaultParseSearch,
} from "@tanstack/react-router";
import { expect, test } from "vite-plus/test";
import { constructionMiddleware, constructionSearch } from "@/features/construction/search";
import { plantsSearchSchema, plantsSearchMiddleware } from "@/features/plants/search";
import { dishesSearchSchema, dishesSearchMiddleware } from "@/features/dishes/search";
import { clothingSearchSchema, clothingSearchMiddleware } from "@/features/clothing/search";
import { creaturesSearchSchema, creaturesSearchMiddleware } from "@/features/creatures/search";
import { furnitureSearchSchema, furnitureSearchMiddleware } from "@/features/furniture/search";
import {
  miscellaneousSearchSchema,
  miscellaneousSearchMiddleware,
} from "@/features/miscellaneous/search";
import {
  omnidexSearchSchema,
  omnidexSearchMiddleware,
  omnidexTabSearch,
} from "@/features/omnidex/browse/search";
import { neighborsSearchSchema, neighborsSearchMiddleware } from "@/features/neighbors/search";
import {
  isletMapLocation,
  resolveStarseaSearch,
  starseaMapNavigation,
  starseaSearchSchema,
  starseaSearchMiddleware,
  updateStarseaSearch,
} from "@/features/starsea/search";
import { vignetteSearchSchema, vignetteSearchMiddleware } from "@/features/vignettes/search";
import { listNavigation } from "./layout";
const root = createRootRoute();
const routeTree = root.addChildren([
  createRoute({
    getParentRoute: () => root,
    path: "/construction",
    validateSearch: constructionSearch,
    search: { middlewares: [constructionMiddleware] },
  }),
  createRoute({
    getParentRoute: () => root,
    path: "/plants",
    validateSearch: plantsSearchSchema,
    search: { middlewares: [plantsSearchMiddleware] },
  }),
  createRoute({
    getParentRoute: () => root,
    path: "/dishes",
    validateSearch: dishesSearchSchema,
    search: { middlewares: [dishesSearchMiddleware] },
  }),
  createRoute({
    getParentRoute: () => root,
    path: "/clothing",
    validateSearch: clothingSearchSchema,
    search: { middlewares: [clothingSearchMiddleware] },
  }),
  createRoute({
    getParentRoute: () => root,
    path: "/creatures",
    validateSearch: creaturesSearchSchema,
    search: { middlewares: [creaturesSearchMiddleware] },
  }),
  createRoute({
    getParentRoute: () => root,
    path: "/furniture",
    validateSearch: furnitureSearchSchema,
    search: { middlewares: [furnitureSearchMiddleware] },
  }),
  createRoute({
    getParentRoute: () => root,
    path: "/miscellaneous",
    validateSearch: miscellaneousSearchSchema,
    search: { middlewares: [miscellaneousSearchMiddleware] },
  }),
  createRoute({
    getParentRoute: () => root,
    path: "/omnidex",
    validateSearch: omnidexSearchSchema,
    search: { middlewares: [omnidexSearchMiddleware] },
  }),
  createRoute({
    getParentRoute: () => root,
    path: "/neighbors",
    validateSearch: neighborsSearchSchema,
    search: { middlewares: [neighborsSearchMiddleware] },
  }),
  createRoute({
    getParentRoute: () => root,
    path: "/starsea",
    validateSearch: starseaSearchSchema,
    search: { middlewares: [starseaSearchMiddleware] },
  }),
  createRoute({
    getParentRoute: () => root,
    path: "/vignettes",
    validateSearch: vignetteSearchSchema,
    search: { middlewares: [vignetteSearchMiddleware] },
  }),
]);
test.each([
  { path: "/construction", schema: constructionSearch, filter: { view: "decalGroups" } },
  {
    path: "/plants",
    schema: plantsSearchSchema,
    filter: { view: "seeds", series: ["2"], harvestCounts: ["3"] },
  },
  {
    path: "/plants",
    schema: plantsSearchSchema,
    filter: { view: "stocks", categories: ["flowerPlant", "growthStage"] },
  },
  {
    path: "/plants",
    schema: plantsSearchSchema,
    filter: { view: "series", flowerColors: ["20024"] },
  },
  { path: "/plants", schema: plantsSearchSchema, filter: { groups: ["301"] } },
  {
    path: "/dishes",
    schema: dishesSearchSchema,
    filter: {
      view: "ingredients",
      themeSeasons: ["1"],
      ingredientColors: ["21"],
      sort: "recipes-desc",
    },
  },
  { path: "/dishes", schema: dishesSearchSchema, filter: { view: "series", rarities: ["2"] } },
  {
    path: "/dishes",
    schema: dishesSearchSchema,
    filter: { minStrength: 0, maxStrength: 50, sort: "strength-asc" },
  },
  {
    path: "/clothing",
    schema: clothingSearchSchema,
    filter: { view: "appearances", categories: ["508"] },
  },
  { path: "/clothing", schema: clothingSearchSchema, filter: { view: "outfits", rarities: ["1"] } },
  {
    path: "/clothing",
    schema: clothingSearchSchema,
    filter: { view: "neighborOutfit", categories: ["1"] },
  },
  {
    path: "/clothing",
    schema: clothingSearchSchema,
    filter: { view: "toolSkins", rarities: ["2"] },
  },
  {
    path: "/creatures",
    schema: creaturesSearchSchema,
    filter: { view: "series", rarities: ["2"] },
  },
  { path: "/furniture", schema: furnitureSearchSchema, filter: { view: "sets", rarities: ["2"] } },
  {
    path: "/miscellaneous",
    schema: miscellaneousSearchSchema,
    filter: { view: "utilities", rarities: ["1"] },
  },
  { path: "/omnidex", schema: omnidexSearchSchema, filter: { tags: ["1"], tagMode: "or" } },
  { path: "/neighbors", schema: neighborsSearchSchema, filter: { galaxy: 1 } },
  { path: "/starsea", schema: starseaSearchSchema, filter: { region: 12 } },
  { path: "/vignettes", schema: vignetteSearchSchema, filter: { site: "land" } },
] as const)("$path 只保留当前查询并省略默认值", ({ path, schema, filter }) => {
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  for (const q of ['花 & + # ? "', "123", "true"]) {
    const input = { ...filter, q, layout: "table" };
    const search = schema.parse({
      ...input,
      items: { q: "旧查询" },
      acquisition: ["162"],
      page: 3,
    });
    const location = router.buildLocation({ to: path, search });
    expect(defaultParseSearch(location.searchStr)).toEqual(input);
    expect(schema.parse(defaultParseSearch(location.searchStr))).toEqual(search);
  }
  const defaultLayout = path === "/starsea" ? "map" : "grid";
  expect(schema.parse({}).layout).toBe(defaultLayout);
  expect(
    router.buildLocation({ to: path, search: schema.parse({ layout: defaultLayout }) }).href,
  ).toBe(path);
  expect(
    router.buildLocation({
      to: path,
      search: schema.parse({
        view: "invalid",
        sort: "invalid",
        q: [],
        layout: path === "/starsea" ? "invalid" : "map",
      }),
    }).href,
  ).toBe(path);
});
test("星海分享链接只记录主动选择的区域和星屿，地图布局省略", () => {
  const router = createRouter({ routeTree, history: createMemoryHistory() });
  const initial = starseaSearchSchema.parse({ q: "铁矿石", mapRegion: 1, islet: 24 });
  const switched = starseaMapNavigation(initial, 2);
  expect(switched).toMatchObject({ replace: true, resetScroll: false });
  expect(
    defaultParseSearch(router.buildLocation({ to: "/starsea", ...switched }).searchStr),
  ).toEqual({ q: "铁矿石", mapRegion: 2 });
  const selected = starseaMapNavigation(switched.search, 2, 79);
  expect(
    defaultParseSearch(router.buildLocation({ to: "/starsea", ...selected }).searchStr),
  ).toEqual({ q: "铁矿石", mapRegion: 2, islet: 79 });
  expect(router.buildLocation(isletMapLocation(2, 79)).href).toBe("/starsea?region=2&islet=79");
  const filtered = starseaSearchSchema.parse({ region: 2 });
  expect(
    router.buildLocation({ to: "/starsea", ...starseaMapNavigation(filtered, 2, 79) }).href,
  ).toBe("/starsea?region=2&islet=79");
  expect(router.buildLocation({ to: "/starsea", search: { layout: "grid" } }).href).toBe(
    "/starsea?layout=grid",
  );
});
test("星海跨区定位后切换布局再返回地图，分享地址保持一致", () => {
  const router = createRouter({ routeTree, history: createMemoryHistory() });
  const data = { regions: [{ id: 1 }, { id: 2 }], islets: [{ id: 23, regions: [{ id: 2 }] }] };
  const initial = "?mapRegion=2&islet=23";
  const search = starseaSearchSchema.parse(defaultParseSearch(initial));
  const table = updateStarseaSearch(resolveStarseaSearch(data, search), { layout: "table" });
  const map = updateStarseaSearch(resolveStarseaSearch(data, table), { layout: "map" });
  expect(router.buildLocation({ to: "/starsea", search: map }).searchStr).toBe(initial);
});
test("万象收藏从物品列表切到奖励页签，后退恢复列表的奇季筛选和排序", () => {
  const history = createMemoryHistory({ initialEntries: ["/omnidex"] });
  const router = createRouter({ routeTree, history });
  const items = omnidexSearchSchema.parse({ themeSeasons: ["1"], sort: "name-desc" });
  const table = { ...items, layout: "table" } as const;
  const list = router.buildLocation({ to: "/omnidex", search: table });
  history.replace(list.href);
  const rewards = listNavigation(table, omnidexTabSearch("categories", table));
  expect(rewards).toMatchObject({ replace: false, resetScroll: true });
  history.push(router.buildLocation({ to: "/omnidex", search: rewards.search }).href);
  expect(defaultParseSearch(history.location.search)).toMatchObject({
    view: "rewards",
    categories: ["season-1"],
  });
  history.back();
  expect(omnidexSearchSchema.parse(defaultParseSearch(history.location.search))).toEqual(table);
});

test("切换布局替换当前记录，切换页签保留布局，后退恢复原页签查询", async () => {
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({
      initialEntries: [`/plants?view=seeds&q=${encodeURIComponent("小麦")}&sort=name-desc`],
    }),
  });
  await router.load();
  const current = plantsSearchSchema.parse(router.state.location.search);
  const table = router.buildLocation({ to: "/plants", search: { ...current, layout: "table" } });
  router.history.replace(table.href);
  await router.load();
  const initial = router.state.location;
  expect(router.history.length).toBe(1);
  const next = router.buildLocation({
    to: "/plants",
    search: plantsSearchSchema.parse({ view: "series", layout: initial.search.layout }),
  });
  router.history.push(next.href);
  await router.load();
  expect(router.state.location.search).toEqual({ view: "series", layout: "table" });
  router.history.back();
  await router.load();
  expect(router.state.location.href).toBe(initial.href);
  expect(router.state.location.search).toMatchObject({
    view: "seeds",
    q: "小麦",
    sort: "name-desc",
    layout: "table",
  });
});
