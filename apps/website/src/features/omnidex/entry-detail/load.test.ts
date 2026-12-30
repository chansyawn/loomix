import { listOrigin } from "@/features/entry-relations/list-origin";
import { prepareRouteSearch } from "@/features/name-search/matcher";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { afterEach, expect, test, vi } from "vite-plus/test";
import { emptyHairDyeing } from "@loomix/schema/hair-dyeing";
import { routeTree } from "../../../routeTree.gen";
import { Route as OmnidexEntryRoute } from "../../../routes/omnidex_.$id";
import { addFixtureRecords, catalogFixture, fixtureRequest } from "../data/fixture";
import {
  plantItemFixture,
  plantSeedFixture,
  plantSeriesFixture,
  plantsDataFixture,
} from "@/features/plants/fixture";
import { omnidexEntryLocation, omnidexEntryRouteId } from "../entry-location";
import { resolveSiteNavigation } from "@/features/site-shell/navigation";
import { prepareOmnidexEntry } from "./load";
import { detailId } from "@loomix/schema/website-resources";
import { neighborFixture } from "@/features/neighbors/fixture";

function setup(
  href: string,
  intercept: (request: typeof fetch) => typeof fetch = (request) => request,
) {
  const appearance = {
    name: "发型",
    image: null,
    rarity: null,
    description: null,
    classificationTags: [{ value: "508", label: "发型" }],
    unlockCards: [],
  };
  const resources = catalogFixture(
    {
      clothing: {
        items: [],
        outfits: [],
        neighborOutfit: [],
        toolSkins: [],
        appearances: [
          { ...appearance, id: 40 },
          { ...appearance, id: 41, classificationTags: [{ value: "990", label: "面部" }] },
          { ...appearance, id: 42 },
        ],
      },
      plants: plantsDataFixture({
        items: [
          plantItemFixture({ id: 1, plantType: "crop" }),
          ...[2, 3, 4].map((id) => plantItemFixture({ id, plantType: "flower" })),
        ],
        seeds: [plantSeedFixture({ id: 20, plantIds: [1], areaLoad: 200 })],
        series: [
          plantSeriesFixture({ id: 100, plantIds: [1] }),
          plantSeriesFixture({
            id: 110,
            plantIds: [2, 3, 4, 1],
            flowerBreeding: [
              { parentItemIds: [2, 2], productItemId: 3 },
              { parentItemIds: [1, 2], productItemId: 3 },
            ],
          }),
        ],
      }),
    },
    [{ kind: "cropPlant", id: 1001, name: "番茄株", harvestItemId: 1, areaLoad: 200 }],
  );
  const { catalog, gameplayTags } = resources;
  addFixtureRecords(
    catalog,
    gameplayTags,
    { kind: "clothing", id: 50, name: "眠月睡袍" },
    {
      kind: "clothing",
      id: 52,
      name: "贝壳水壶",
      category: "工具",
      acquisitionHints: [{ sourceId: 888, label: "活动奖励" }],
    },
    {
      kind: "flowerPlant",
      id: 56000,
      name: "百合株",
      harvestItemId: 2,
      seedlingItemId: 56600,
      budItemId: 56400,
    },
    { kind: "growthStage", id: 56600, name: "百合花苗" },
    { kind: "growthStage", id: 56400, name: "百合花苞" },
    { kind: "neighborOutfit", id: 51, name: "眠月睡袍", playerItemId: 50, neighborId: 1 },
    {
      kind: "furniture",
      id: 60,
      name: "庭院木桥",
      areaLoad: 0,
      image: { assetId: `assets/${"b".repeat(64)}.webp`, variant: "icon" },
    },
    {
      kind: "inspoCard",
      id: 61,
      name: "创想卡：庭院木桥",
      inspoBoxId: null,
      front: { background: null },
      craftingRecipe: { productItemId: 60, craftingMaterials: null },
    },
    {
      kind: "appearanceUnlockCard",
      id: 62,
      name: "发型解锁卡",
      unlocksAppearanceId: 40,
      front: null,
    },
    {
      kind: "dish",
      id: 63,
      name: "花果茶",
      areaLoad: 125,
      image: { assetId: `assets/${"c".repeat(64)}.webp`, variant: "icon" },
      cookingRecipe: {
        difficultyId: null,
        cookwareId: null,
        difficulty: null,
        unlockCondition: null,
        cookware: null,
        tastes: null,
        slots: [
          { kind: "item", position: 1, itemId: 1 },
          {
            kind: "tags",
            position: 2,
            expression: { kind: "tag", tagId: 10 },
            itemIds: [1, 2, 3],
          },
        ],
        chanceSource: null,
      },
    },
    {
      kind: "cookingRecipeItem",
      id: 64,
      name: "菜谱：花果茶",
      dishId: 63,
      front: {
        background: { assetId: `assets/${"d".repeat(64)}.webp`, variant: "card-background" },
      },
    },
    { kind: "reference", id: 99, name: "发型" },
    { kind: "material", id: 200002, name: "碎钱" },
    { kind: "material", id: 200003, name: "足迹" },
    { kind: "material", id: 200014, name: "友邻服饰币" },
  );
  catalog.shops.push(
    { id: "glennsGoods", name: "格连商店" },
    { id: "loomixMart", name: "络米电视购" },
    {
      id: "neighborWardrobe",
      name: "友邻衣橱",
    },
  );
  catalog.purchaseOffers.push(
    ...[61, 62].map((id) => ({
      id: `loomixMart:${id}`,
      shopId: "loomixMart" as const,
      deliveredItemId: id,
      currencyItemId: 200003,
      price: { kind: "fixed" as const, amount: 500 },
    })),
    {
      id: "loomixMart:1",
      shopId: "loomixMart",
      deliveredItemId: 50,
      currencyItemId: 200003,
      price: { kind: "fixed", amount: 1500 },
      note: "任务/限时货架",
    },
    {
      id: "loomixMart:3",
      shopId: "loomixMart",
      deliveredItemId: 50,
      currencyItemId: 200003,
      price: { kind: "fixed", amount: 1800 },
    },
    {
      id: "neighborWardrobe:1",
      shopId: "neighborWardrobe",
      deliveredItemId: 51,
      currencyItemId: 200014,
      price: { kind: "fixed", amount: 600 },
    },
    {
      id: "loomixMart:2",
      shopId: "loomixMart",
      deliveredItemId: 99,
      currencyItemId: 200003,
      price: { kind: "fixed", amount: 100 },
    },
  );
  catalog.cookingMastery.push(
    { id: 1, saleBonusBasisPoints: null },
    { id: 2, saleBonusBasisPoints: 2000 },
  );
  catalog.sellPrices.push(
    ...[61, 64].map((itemId) => ({
      id: `glennsGoods:${itemId}`,
      shopId: "glennsGoods" as const,
      itemId,
      currencyItemId: 200002,
      price: { kind: "base" as const, amount: 10 },
    })),
    {
      id: "glennsGoods:63",
      shopId: "glennsGoods",
      itemId: 63,
      currencyItemId: 200002,
      price: { kind: "ingredients" },
    },
    {
      id: "glennsGoods:1",
      shopId: "glennsGoods",
      itemId: 1,
      currencyItemId: 200002,
      price: { kind: "base", amount: 2 },
    },
    {
      id: "glennsGoods:2",
      shopId: "glennsGoods",
      itemId: 2,
      currencyItemId: 200002,
      price: { kind: "base", amount: 9 },
    },
  );
  const database = neighborFixture().database;
  const request = vi.fn(
    intercept(
      fixtureRequest({
        ...resources,
        neighbors: {
          ...database,
          neighbors: database.neighbors.map((neighbor) => ({
            ...neighbor,
            gifts: {
              love: { itemIds: [], tagIds: [] },
              favor: { itemIds: [], tagIds: [] },
              dislike: { itemIds: [], tagIds: [] },
            },
          })),
        },
        hairDyeing: {
          ...emptyHairDyeing(),
          hairstyleConfigs: [
            {
              itemId: 40,
              regions: [
                { id: 9, name: "整体发色", colorGroupIds: [50], defaultColorBlockId: null },
              ],
            },
          ],
          colorGroups: [
            {
              id: 50,
              name: "颜色",
              displayColor: [0, 0, 0, 255],
              icon: null,
              colorBlockIds: [10],
              unlock: {
                mode: "full",
                sort: 0,
                flowerMatchEnabled: false,
                unlockCost: null,
                dyeCost: null,
              },
            },
          ],
          colorBlocks: [{ id: 10, displayColor: [0, 0, 0, 255], icon: null, visualKind: "tint" }],
        },
      }),
    ),
  );
  vi.stubGlobal("fetch", request);
  const root = createRootRoute({ beforeLoad: prepareRouteSearch });
  const detail = createRoute({
    getParentRoute: () => root,
    path: "/omnidex/$id",
    loader: OmnidexEntryRoute.options.loader,
    staticData: OmnidexEntryRoute.options.staticData,
  });
  return createRouter({
    history: createMemoryHistory({ initialEntries: [href] }),
    routeTree: root.addChildren([detail]),
  });
}

afterEach(() => vi.unstubAllGlobals());

function detailLoaderData(router: ReturnType<typeof setup>) {
  type LoaderData = typeof OmnidexEntryRoute.types.loaderData;
  const match = router.state.matches.at(-1);
  if (match?.status === "error") throw match.error;
  return (match?.loaderData as LoaderData | undefined)?.detail;
}

test("工具皮肤沿用图鉴详情地址，并提供专属默认返回目标", async () => {
  const router = setup("/omnidex/52");
  await router.load();
  expect(detailLoaderData(router)).toMatchObject({
    model: {
      category: "clothing",
      detail: {
        kind: "item",
        record: { id: 52, acquisitionHints: [{ sourceId: 888, label: "活动奖励" }] },
      },
    },
    defaultReturnLocation: { to: "/clothing", search: { view: "toolSkins" } },
  });
  expect(resolveSiteNavigation(router.state, true)).toMatchObject({
    activePath: "/clothing",
    detailTitle: "贝壳水壶",
  });
});

test.each([
  ["/omnidex?q=水壶", "全部物品"],
  ["/omnidex?view=rewards&q=水壶", "集齐奖励"],
  ["/omnidex?view=rewards&scope=categories#category-17", "数量奖励"],
])("图鉴详情在水合后使用历史列表来源和页签 %s", async (href, listTitle) => {
  const router = setup(href);
  const origin = listOrigin(router.state.location);
  router.history.push("/omnidex/52", { listOrigin: origin });
  await router.load();

  expect(resolveSiteNavigation(router.state, false).activePath).toBe("/clothing");
  expect(resolveSiteNavigation(router.state, true)).toMatchObject({
    activePath: "/omnidex",
    listTitle,
  });
});

test.each([
  [
    50,
    {
      name: "络米电视购",
      prices: [
        { priceLabel: "1800 足迹", note: null },
        { priceLabel: "1500 足迹", note: "任务/限时货架" },
      ],
    },
  ],
  [
    51,
    {
      name: "友邻衣橱",
      prices: [{ priceLabel: "600 友邻服饰币", note: null }],
    },
  ],
] as const)("同名服饰详情 %i 只展示直接交付给该款的商店报价", async (id, shop) => {
  const router = setup(`/omnidex/${id}#purchase-offers`);
  await router.load();
  expect(router.state.matches.at(-1)?.status).toBe("success");
  expect(detailLoaderData(router)?.quotes).toMatchObject([shop]);
});

test.each([40, 100])("外观和集合 %i 的详情不继承其他物品的报价", async (id) => {
  const router = setup(`/omnidex/${id}`);
  await router.load();
  expect(router.state.matches.at(-1)?.status).toBe("success");
  expect(detailLoaderData(router)?.quotes).toBeUndefined();
});

test.each([
  [60, 61, true, true],
  [40, 62, true, false],
  [63, 64, false, true],
] as const)("图鉴详情 %i 按卡片 %i 的身份读取下方报价", async (id, cardId, purchase, sell) => {
  const router = setup(`/omnidex/${id}`);
  await router.load();
  const entry = detailLoaderData(router);
  expect(router.state.matches.at(-1)?.status).toBe("success");
  const card = entry?.cardDetails?.[cardId];
  expect(card).toBeDefined();
  expect(card?.purchase?.[0]?.prices[0]?.price).toEqual(
    purchase ? { kind: "fixed", amount: 500 } : undefined,
  );
  expect(card?.sell.map(({ price }) => price)).toEqual(sell ? [{ kind: "base", amount: 10 }] : []);
  expect(entry?.quotes).toBeUndefined();
  expect(entry?.sell?.map(({ price }) => price)).toMatchObject(
    id === 63 ? [{ kind: "ingredients", range: { min: 4, max: 13 } }] : [],
  );
});

test("菜肴详情读取指定和候选食材的格连出售价，保留菜谱卡报价", async () => {
  const router = setup("/omnidex/63#slot-2");
  await router.load();
  const entry = detailLoaderData(router);
  expect(entry?.ingredientPrices).toEqual({
    shop: { id: "glennsGoods", name: "格连商店" },
    currencies: [{ name: "碎钱", image: null }],
    byItem: {
      1: { currencyIndex: 0, price: { kind: "base", amount: 2 } },
      2: { currencyIndex: 0, price: { kind: "base", amount: 9 } },
    },
  });
  expect(entry?.cardDetails?.[64]?.sell).toMatchObject([{ price: { kind: "base", amount: 10 } }]);
});

test.each([
  ["/omnidex/1", 1, "item"],
  ["/omnidex/20", 20, "seed"],
  ["/omnidex/1001", 1001, "harvestablePlant"],
  ["/omnidex/56000", 56000, "harvestablePlant"],
  ["/omnidex/100", 100, "series"],
  ["/omnidex/100?focus=1", 100, "series"],
  ["/omnidex/100?focus=999", 100, "series"],
  ["/omnidex/100?focus=invalid", 100, "series"],
])("路由 %s 始终加载路径对应的独立详情", async (href, id, kind) => {
  const router = setup(href);
  await router.load();
  expect(router.state.location.href).toBe(href);
  expect(detailLoaderData(router)).toMatchObject({
    entry: { id },
    model: { category: "plants", detail: { kind, record: { id } } },
  });
  expect(router.buildLocation(omnidexEntryLocation({ id: 20 })).href).toBe("/omnidex/20");
});

test.each([2, 4, 110])("花卉详情 %s 带上本系列已收录的花朵和配方", async (id) => {
  const router = setup(`/omnidex/${id}#flower-breeding`);
  await router.load();
  expect(detailLoaderData(router)).toMatchObject({
    model: {
      category: "plants",
      detail: {
        breeding: [
          {
            id: 110,
            members: [{ id: 2 }, { id: 3 }, { id: 4 }],
            recipes: [{ parentItemIds: [2, 2], productItemId: 3 }],
          },
        ],
      },
    },
  });
});

test.each([1, 20, 100])("非花朵或无配方详情 %s 不提供谱系", async (id) => {
  const router = setup(`/omnidex/${id}`);
  await router.load();
  const detail = detailLoaderData(router)?.model.detail;
  expect(detail).toBeDefined();
  expect(detail && "breeding" in detail ? detail.breeding : []).toEqual([]);
});

const cropGrowth = [
  { kind: "sequence", seed: { id: 20 }, stages: [{ id: 1001, harvest: { id: 1 } }] },
];
const flowerGrowth = [
  { kind: "forms", stages: [{ id: 56600 }, { id: 56400 }, { id: 56000, harvest: { id: 2 } }] },
];

test.each([
  [1, { stocks: [{ id: 1001 }], seeds: [{ id: 20 }], growth: cropGrowth }],
  [20, { harvests: [{ id: 1 }], growth: cropGrowth }],
  [1001, { seeds: [{ id: 20 }], record: { harvest: { id: 1 } }, growth: cropGrowth }],
  [2, { stocks: [{ id: 56000 }], seeds: [], growth: flowerGrowth }],
  [56000, { seeds: [], record: { harvest: { id: 2 } }, growth: flowerGrowth }],
  [56600, { seeds: [], growth: flowerGrowth }],
  [56400, { seeds: [], growth: flowerGrowth }],
])("植物反查按植株自身身份与收获物关系返回 %i 的资料", async (id, expected) => {
  const router = setup(`/omnidex/${id}`);
  await router.load();
  expect(detailLoaderData(router)?.model.detail).toMatchObject(expected);
});

test.each([
  [1, 200],
  [20, 200],
  [1001, 200],
  [60, 0],
  [63, 125],
  [2, undefined],
  [100, undefined],
] as const)("图鉴详情 %i 读取单件或来源植株的负荷，缺少区域上限时仍保留数值", async (id, value) => {
  const router = setup(`/omnidex/${id}`);
  await router.load();
  expect(router.state.matches.at(-1)?.status).toBe("success");
  expect(detailLoaderData(router)?.areaLoad).toEqual(value === undefined ? undefined : { value });
});

test("发型详情在同一份文档中提供调色盘", async () => {
  const urls: string[] = [];
  setup("/omnidex/40#hair-dyeing", (request) => (input, init) => {
    urls.push(input instanceof Request ? input.url : input.toString());
    return request(input, init);
  });
  const entry = await prepareOmnidexEntry("40", (input, init) => fetch(input, init)).request;
  expect(entry.hairDyeing).toMatchObject([{ name: "整体发色", groups: [{ id: 50 }] }]);
  expect(urls).toEqual([expect.stringMatching(/\/omnidex\/details\/1\.json$/)]);
});

test("非发型外观省略染发资料，无配置的发型返回空调色盘", async () => {
  const face = setup("/omnidex/41");
  await face.load();
  expect(detailLoaderData(face)?.hairDyeing).toBeUndefined();
  const hair = setup("/omnidex/42");
  await hair.load();
  expect(detailLoaderData(hair)?.hairDyeing).toEqual([]);
});

test("友邻款详情在同一份文档中提供角色资料", async () => {
  const urls: string[] = [];
  setup("/omnidex/51", (request) => (input, init) => {
    urls.push(input instanceof Request ? input.url : input.toString());
    return request(input, init);
  });
  const entry = await prepareOmnidexEntry("51", (input, init) => fetch(input, init)).request;
  expect(entry.model.detail.record).toEqual({ id: 51, name: "眠月睡袍", image: null });
  expect(entry.model.memberRelations.counterparts).toMatchObject([{ id: 50 }]);
  expect(entry.uses).toEqual({ crafting: [], cooking: [], vignette: [] });
  expect(entry.owner).toMatchObject({
    id: 1,
    name: "蛮蛮",
  });
  expect(urls).toEqual([expect.stringMatching(/\/omnidex\/details\/1\.json$/)]);
});

test.each(["99", "999", "0", "01", "1e2", "-1", "9007199254740992"])(
  "引用、未知或非法记录 %s 返回未找到",
  async (id) => {
    const router = setup(`/omnidex/${id}`);
    await router.load();
    expect(router.state.matches.at(-1)?.status).toBe("notFound");
  },
);

test("图鉴列表直接挂在根路径，旧路径不再匹配", () => {
  const router = createRouter({ history: createMemoryHistory(), routeTree });
  for (const path of [
    "/omnidex",
    "/furniture",
    "/construction",
    "/plants",
    "/creatures",
    "/miscellaneous",
    "/clothing",
    "/dishes",
  ]) {
    const matches = router.matchRoutes(path, {});
    expect(matches.at(-1)?.routeId).toBe(path);
  }
  expect(router.matchRoutes("/omnidex/1", {}).at(-1)?.routeId).toBe(omnidexEntryRouteId);
  for (const path of ["/collections/all", "/collections/plants", "/collections/records/1"]) {
    expect(router.matchRoutes(path, {}).map((match) => match.routeId)).toEqual([routeTree.id]);
  }
});

test("记录编号只接受正安全整数", () => {
  expect(detailId("1")).toBe(1);
  expect(detailId(String(Number.MAX_SAFE_INTEGER))).toBe(Number.MAX_SAFE_INTEGER);
  for (const value of ["0", "-1", "01", "1.5", "1e2", "", "abc", "9007199254740992"])
    expect(detailId(value)).toBeNull();
});
