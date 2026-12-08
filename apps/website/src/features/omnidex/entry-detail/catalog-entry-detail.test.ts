import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { afterEach, expect, test, vi } from "vite-plus/test";
import { emptyHairDyeing } from "@loomix/schema/hair-dyeing";
import { routeTree } from "../../../routeTree.gen";
import { Route as CatalogEntryRoute } from "../../../routes/catalog_.$id";
import { addFixtureRecords, catalogFixture, fixtureRequest } from "../data/fixture";
import {
  plantItemFixture,
  plantSeedFixture,
  plantSeriesFixture,
  plantsDataFixture,
} from "../plants/fixture";
import { catalogEntryLocation, catalogEntryRouteId, omnidexOrigin } from "../entry-location";
import { resolveSiteNavigation } from "@/features/site-shell/navigation";
import { parseCatalogEntryId } from "./catalog-entry-detail";
import { neighborFixture } from "../../neighbors/fixture";

function setup(
  href: string,
  intercept: (request: typeof fetch) => typeof fetch = (request) => request,
) {
  const appearance = {
    name: "发型",
    image: null,
    quality: null,
    description: null,
    category: "发型",
    unlockCards: [],
  };
  const resources = catalogFixture(
    {
      dressUp: {
        items: [],
        outfits: [],
        neighborOutfit: [],
        toolSkins: [],
        appearances: [
          { ...appearance, id: 40 },
          { ...appearance, id: 41, category: "面部" },
          { ...appearance, id: 42 },
        ],
      },
      plants: plantsDataFixture({
        items: [
          plantItemFixture({ id: 1, category: "作物" }),
          ...[2, 3, 4].map((id) => plantItemFixture({ id, category: "花" })),
        ],
        seeds: [plantSeedFixture({ id: 20, plantIds: [1] })],
        series: [
          plantSeriesFixture({ id: 100, plantIds: [1] }),
          plantSeriesFixture({
            id: 110,
            plantIds: [2, 3, 4, 1],
            flowerHybridization: [
              { parentItemIds: [2, 2], productItemId: 3 },
              { parentItemIds: [1, 2], productItemId: 3 },
            ],
          }),
        ],
      }),
    },
    [{ kind: "cropPlant", id: 1001, name: "番茄株", harvestItemId: 1 }],
  );
  const { catalog, gameplayTags } = resources;
  addFixtureRecords(
    catalog,
    gameplayTags,
    { kind: "dressUp", id: 50, name: "眠月睡袍" },
    {
      kind: "dressUp",
      id: 52,
      name: "贝壳水壶",
      category: "工具",
      acquisitionHints: ["活动奖励"],
    },
    { kind: "flowerPlant", id: 56000, name: "百合株", harvestItemId: 2 },
    { kind: "neighborOutfit", id: 51, name: "眠月睡袍", playerItemId: 50, neighborId: 1 },
    {
      kind: "furniture",
      id: 60,
      name: "庭院木桥",
      image: { assetId: `assets/${"b".repeat(64)}.webp`, variant: "icon" },
    },
    {
      kind: "inspoCard",
      id: 61,
      name: "创想卡：庭院木桥",
      inspoBoxId: null,
      front: { background: null },
      recipe: { productId: 60, materials: null },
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
      image: { assetId: `assets/${"c".repeat(64)}.webp`, variant: "icon" },
      cooking: {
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
      productId: 63,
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
      paymentNote: "使用友邻服饰币时，余额不足可用等额碎钱补足。",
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
  catalog.recyclePrices.push(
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
  const request = vi.fn(
    intercept(
      fixtureRequest({
        ...resources,
        neighbors: neighborFixture().database,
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
  const root = createRootRoute();
  const detail = createRoute({
    getParentRoute: () => root,
    path: "/catalog/$id",
    loader: CatalogEntryRoute.options.loader,
    staticData: CatalogEntryRoute.options.staticData,
  });
  return createRouter({
    history: createMemoryHistory({ initialEntries: [href] }),
    routeTree: root.addChildren([detail]),
  });
}

afterEach(() => vi.unstubAllGlobals());

function detailLoaderData(router: ReturnType<typeof setup>) {
  type LoaderData = typeof CatalogEntryRoute.types.loaderData;
  const match = router.state.matches.at(-1);
  if (match?.status === "error") throw match.error;
  return (match?.loaderData as LoaderData | undefined)?.entry;
}

test("工具皮肤沿用图鉴详情地址，并提供专属默认返回目标", async () => {
  const router = setup("/catalog/52");
  await router.load();
  expect(detailLoaderData(router)).toMatchObject({
    model: {
      category: "dressUp",
      detail: { kind: "item", record: { id: 52, acquisitionHints: ["活动奖励"] } },
    },
    defaultReturnLocation: { to: "/dress-up", search: { view: "toolSkins" } },
  });
  expect(resolveSiteNavigation(router.state, true)).toMatchObject({
    activePath: "/dress-up",
    detailTitle: "贝壳水壶",
  });
});

test("图鉴详情的站点导航在水合后优先使用历史列表来源", async () => {
  const router = setup("/catalog?q=水壶");
  const origin = omnidexOrigin(router.state.location);
  router.history.push("/catalog/52", { omnidexOrigin: origin });
  await router.load();

  expect(resolveSiteNavigation(router.state, false).activePath).toBe("/dress-up");
  expect(resolveSiteNavigation(router.state, true).activePath).toBe("/catalog");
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
      paymentNote: "使用友邻服饰币时，余额不足可用等额碎钱补足。",
      prices: [{ priceLabel: "600 友邻服饰币", note: null }],
    },
  ],
] as const)("同名装扮详情 %i 只展示直接交付给该款的商店报价", async (id, shop) => {
  const router = setup(`/catalog/${id}#purchase-offers`);
  await router.load();
  expect(router.state.matches.at(-1)?.status).toBe("success");
  expect(detailLoaderData(router)?.quotes).toMatchObject([shop]);
});

test.each([40, 100])("外观和集合 %i 的详情不继承其他物品的报价", async (id) => {
  const router = setup(`/catalog/${id}`);
  await router.load();
  expect(router.state.matches.at(-1)?.status).toBe("success");
  expect(detailLoaderData(router)?.quotes).toBeUndefined();
});

test.each([
  [60, 61, true, true],
  [40, 62, true, false],
  [63, 64, false, true],
] as const)("图鉴详情 %i 按卡片 %i 的身份读取下方报价", async (id, cardId, purchase, recycle) => {
  const router = setup(`/catalog/${id}`);
  await router.load();
  const entry = detailLoaderData(router);
  expect(router.state.matches.at(-1)?.status).toBe("success");
  const card = entry?.cardDetails?.[cardId];
  expect(card).toBeDefined();
  expect(card?.purchase?.[0]?.prices[0]?.price).toEqual(
    purchase ? { kind: "fixed", amount: 500 } : undefined,
  );
  expect(card?.recycle.map(({ price }) => price)).toEqual(
    recycle ? [{ kind: "base", amount: 10 }] : [],
  );
  expect(entry?.quotes).toBeUndefined();
  expect(entry?.recycle?.map(({ price }) => price)).toMatchObject(
    id === 63 ? [{ kind: "ingredients", estimate: { min: 4, max: 13 } }] : [],
  );
});

test("菜肴详情读取指定和候选食材的格连回收价，保留菜谱卡报价", async () => {
  const router = setup("/catalog/63#slot-2");
  await router.load();
  const entry = detailLoaderData(router);
  expect(Object.keys(entry?.ingredientPrices ?? {})).toEqual(["1", "2"]);
  expect(entry?.ingredientPrices?.[1]).toMatchObject({
    shop: { id: "glennsGoods" },
    currency: { name: "碎钱" },
    price: { kind: "base", amount: 2 },
  });
  expect(entry?.ingredientPrices?.[2]).toMatchObject({ price: { kind: "base", amount: 9 } });
  expect(entry?.cardDetails?.[64]?.recycle).toMatchObject([
    { price: { kind: "base", amount: 10 } },
  ]);
});

test.each([
  ["/catalog/1", 1, "item"],
  ["/catalog/20", 20, "seed"],
  ["/catalog/1001", 1001, "harvestablePlant"],
  ["/catalog/56000", 56000, "harvestablePlant"],
  ["/catalog/100", 100, "series"],
  ["/catalog/100?focus=1", 100, "series"],
  ["/catalog/100?focus=999", 100, "series"],
  ["/catalog/100?focus=invalid", 100, "series"],
])("路由 %s 始终加载路径对应的独立详情", async (href, id, kind) => {
  const router = setup(href);
  await router.load();
  expect(router.state.location.href).toBe(href);
  expect(detailLoaderData(router)).toMatchObject({
    record: { id },
    model: { category: "plants", detail: { kind, record: { id } } },
  });
  expect(router.buildLocation(catalogEntryLocation({ id: 20 })).href).toBe("/catalog/20");
});

test.each([2, 4, 110])("花卉详情 %s 带上本系列已收录的花朵和配方", async (id) => {
  const router = setup(`/catalog/${id}#flower-hybridization`);
  await router.load();
  expect(detailLoaderData(router)).toMatchObject({
    model: {
      category: "plants",
      detail: {
        hybridization: [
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
  const router = setup(`/catalog/${id}`);
  await router.load();
  const detail = detailLoaderData(router)?.model.detail;
  expect(detail).toBeDefined();
  expect(detail && "hybridization" in detail ? detail.hybridization : []).toEqual([]);
});

test.each([
  [1, { stocks: [{ id: 1001 }], seeds: [{ id: 20 }] }],
  [1001, { seeds: [{ id: 20 }], record: { harvest: { id: 1 } } }],
  [56000, { seeds: [], record: { harvest: { id: 2 } } }],
])("植物反查按植株自身身份与收获物关系返回 %i 的资料", async (id, expected) => {
  const router = setup(`/catalog/${id}`);
  await router.load();
  expect(detailLoaderData(router)?.model.detail).toMatchObject(expected);
});

test("发型详情独立完成加载，延迟且失败的染色请求可重试", async () => {
  let releaseResponse!: (response: Response) => void;
  const response = new Promise<Response>((resolve) => {
    releaseResponse = resolve;
  });
  let notifyRequested!: () => void;
  const requested = new Promise<void>((resolve) => {
    notifyRequested = resolve;
  });
  let requests = 0;
  const router = setup("/catalog/40#hair-dyeing", (request) => (input, init) => {
    if (typeof input === "string" && input.endsWith("/hair-dyeing.json") && ++requests === 1) {
      notifyRequested();
      return response;
    }
    return request(input, init);
  });
  await router.load();
  const match = router.state.matches.at(-1);
  expect(match?.status).toBe("success");
  expect(requests).toBe(0);
  const read = detailLoaderData(router)?.readHairDyeing;
  if (!read) throw new Error("发型详情缺少染色加载函数");
  const pending = read();
  await requested;
  expect(router.state.matches.at(-1)?.status).toBe("success");
  releaseResponse(new Response(null, { status: 503 }));
  await expect(pending).rejects.toThrow("503");
  await expect(read()).resolves.toMatchObject([{ name: "整体发色", groups: [{ id: 50 }] }]);
  expect(requests).toBe(2);
});

test("非发型外观省略染色加载，无配置的发型返回空调色盘", async () => {
  const face = setup("/catalog/41");
  await face.load();
  expect(detailLoaderData(face)?.readHairDyeing).toBeUndefined();
  const hair = setup("/catalog/42");
  await hair.load();
  await expect(detailLoaderData(hair)?.readHairDyeing?.()).resolves.toEqual([]);
});

test("友邻款先加载基础详情，角色资料可在失败后重新读取", async () => {
  let requests = 0;
  const router = setup("/catalog/51", (request) => (input, init) => {
    if (typeof input === "string" && input.endsWith("/neighbors.json") && ++requests === 1)
      return Promise.resolve(new Response(null, { status: 503 }));
    return request(input, init);
  });
  await router.load();
  const read = detailLoaderData(router)?.readOwner;
  if (!read) throw new Error("缺少友邻资料读取函数");
  expect(requests).toBe(0);
  await expect(read()).rejects.toThrow("503");
  await expect(read()).resolves.toMatchObject({ id: 1, name: "蛮蛮" });
  expect(requests).toBe(2);
});

test.each(["99", "999", "0", "01", "1e2", "-1", "9007199254740992"])(
  "引用、未知或非法记录 %s 返回未找到",
  async (id) => {
    const router = setup(`/catalog/${id}`);
    await router.load();
    expect(router.state.matches.at(-1)?.status).toBe("notFound");
  },
);

test("图鉴列表直接挂在根路径，旧路径不再匹配", () => {
  const router = createRouter({ history: createMemoryHistory(), routeTree });
  for (const path of [
    "/catalog",
    "/furniture",
    "/plants",
    "/creatures",
    "/miscellaneous",
    "/dress-up",
    "/dishes",
  ]) {
    const matches = router.matchRoutes(path, {});
    expect(matches.at(-1)?.routeId).toBe(path);
  }
  expect(router.matchRoutes("/catalog/1", {}).at(-1)?.routeId).toBe(catalogEntryRouteId);
  for (const path of ["/collections/all", "/collections/plants", "/collections/records/1"]) {
    expect(router.matchRoutes(path, {}).map((match) => match.routeId)).toEqual([routeTree.id]);
  }
});

test("记录编号只接受正安全整数", () => {
  expect(parseCatalogEntryId("1")).toBe(1);
  expect(parseCatalogEntryId(String(Number.MAX_SAFE_INTEGER))).toBe(Number.MAX_SAFE_INTEGER);
  for (const value of ["0", "-1", "01", "1.5", "1e2", "", "abc", "9007199254740992"])
    expect(parseCatalogEntryId(value)).toBeNull();
});
