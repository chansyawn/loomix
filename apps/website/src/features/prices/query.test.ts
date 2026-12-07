import type { PurchaseOffer } from "@loomix/schema/catalog";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { expect, test } from "vite-plus/test";
import { catalogFixture } from "@/features/omnidex/data/fixture";
import { buildPriceData } from "./data";
import {
  compactPriceSearch,
  priceSearchSchema,
  queryPrices,
  resolvePriceSearch,
  switchPriceView,
} from "./query";

function fixture() {
  const { catalog } = catalogFixture({}, [
    { kind: "furniture", id: 1, name: "粉白陶瓷杯" },
    { kind: "dressUp", id: 2, name: "露草农服" },
    { kind: "creature", id: 3, name: "虎斑蝶" },
    { kind: "creature", id: 4, name: "金翅雀鲷" },
    { kind: "dish", id: 5, name: "蒸海鲜" },
    { kind: "dressUp", id: 6, name: "花焰团圆提灯" },
    { kind: "material", id: 7, name: "每日兑换券" },
    { kind: "material", id: 200002, name: "碎钱" },
    { kind: "reference", id: 200003, name: "足迹" },
    { kind: "material", id: 200006, name: "街乐果冻" },
  ]);
  catalog.shops.push({ id: "gelian", name: "格连商店" }, { id: "starryMarket", name: "星空街市" });
  catalog.recyclePrices.push(
    { itemId: 1, gelian: { kind: "base", amount: 24 } },
    { itemId: 2, gelian: { kind: "base", amount: 150 }, neighborWardrobe: 500 },
    { itemId: 3, gelian: { kind: "creatureStars", amounts: [16, 18, 21] } },
    { itemId: 4, gelian: { kind: "creatureStars", amounts: [15, 18, 22] } },
    { itemId: 5, gelian: { kind: "ingredients" } },
    { itemId: 6, neighborWardrobe: 205 },
  );
  const cup: PurchaseOffer = {
    id: "gelian:cup",
    shopId: "gelian",
    deliveredItemId: 1,
    currencyItemId: 200002,
    price: { kind: "fixed", amount: 60 },
  };
  catalog.purchaseOffers.push(
    cup,
    { ...cup, id: "gelian:dup" },
    { ...cup, id: "gelian:note", note: "任务/限时货架" },
    { ...cup, id: "gelian:full", price: { kind: "fixed", amount: 120 } },
    {
      ...cup,
      id: "gelian:footprints",
      currencyItemId: 200003,
      price: { kind: "fixed", amount: 15 },
    },
    {
      ...cup,
      id: "market:shirt",
      shopId: "starryMarket",
      deliveredItemId: 2,
      price: { kind: "fixed", amount: 0 },
    },
    {
      id: "market:ticket",
      shopId: "starryMarket",
      deliveredItemId: 7,
      currencyItemId: 200006,
      price: {
        kind: "dailyPurchaseCount",
        entries: [
          { purchasedToday: 0, amount: 0 },
          { purchasedToday: 1, amount: 2 },
        ],
      },
    },
  );
  return buildPriceData(catalog, () => null);
}

test("购买报价按完整条款去重，付款货币从完整目录解析", () => {
  const data = fixture();
  const cup = data.purchase.get(1)!;
  expect(cup.shops[0]!.quotes.map(({ id }) => id)).toEqual([
    "gelian:cup",
    "gelian:note",
    "gelian:full",
    "gelian:footprints",
  ]);
  expect(cup.minimumByCurrency.get(200002)).toBe(60);
  expect(cup.shops[0]!.quotes[3]!.currency.name).toBe("足迹");
  expect(data.purchase.get(7)?.shops[0]?.quotes[0]?.price).toMatchObject({
    kind: "dailyPurchaseCount",
    entries: [
      { purchasedToday: 0, amount: 0 },
      { purchasedToday: 1, amount: 2 },
    ],
  });
  expect(data.fixedCurrencies.has(200006)).toBe(false);

  const search = priceSearchSchema.parse({ view: "buy", sort: "purchase:200002" });
  const ascending = queryPrices(data, search);
  expect(ascending.map(({ id }) => id)).toEqual([2, 1, 7]);
  expect(ascending[1]).toBe(cup);
  expect(queryPrices(data, { ...search, direction: "desc" }).map(({ id }) => id)).toEqual([
    1, 2, 7,
  ]);
});

test("两张价格表收录有报价的正式物品，独立详情只决定是否链接", () => {
  const { catalog } = catalogFixture({}, [
    { kind: "reference", id: 1, name: "礼帽魔术券" },
    {
      kind: "inspoCard",
      id: 2,
      name: "创想卡：庭院柚木桥",
      inspoBoxId: null,
      recipe: { productId: 6, materials: null },
      front: { background: null },
    },
    {
      kind: "appearanceUnlockCard",
      id: 3,
      name: "发型：淑女双卷",
      unlocksAppearanceId: 7,
      front: null,
    },
    {
      kind: "cookingRecipeItem",
      id: 4,
      name: "蒸海鲜菜谱",
      productId: 8,
      front: { background: { assetId: "recipe", variant: "card-background" } },
    },
    { kind: "material", id: 5, name: "未报价物品" },
    { kind: "furniture", id: 6, name: "庭院柚木桥" },
    { kind: "appearance", id: 7, name: "淑女双卷" },
    { kind: "dish", id: 8, name: "蒸海鲜" },
    { kind: "material", id: 200002, name: "碎钱" },
    { kind: "material", id: 200006, name: "街乐果冻" },
  ]);
  catalog.shops.push({ id: "gelian", name: "格连商店" });
  for (const id of [1, 2, 3, 4]) {
    catalog.purchaseOffers.push({
      id: `gelian:${id}`,
      shopId: "gelian",
      deliveredItemId: id,
      currencyItemId: id === 1 ? 200006 : 200002,
      price: { kind: "fixed", amount: 60 },
    });
  }
  for (const itemId of [2, 3, 4]) {
    catalog.recyclePrices.push({ itemId, gelian: { kind: "base", amount: 24 } });
  }

  const data = buildPriceData(catalog, () => null);
  for (const rows of [data.purchase, data.recycle]) {
    expect([...rows.values()].map(({ id, hasDetail }) => [id, hasDetail])).toEqual([
      [2, false],
      [3, false],
      [4, false],
    ]);
  }
  expect([...data.fixedCurrencies.keys()]).toEqual([200002]);
  const oldLink = priceSearchSchema.parse({ view: "buy", item: 1 });
  expect(resolvePriceSearch(data, oldLink).item).toBeUndefined();
});

test.each([
  { sort: "gelian:base", asc: [1, 2], desc: [2, 1] },
  { sort: "gelian:1", asc: [4, 3], desc: [3, 4] },
  { sort: "gelian:2", asc: [3, 4], desc: [3, 4] },
  { sort: "gelian:3", asc: [3, 4], desc: [4, 3] },
  { sort: "wardrobe", asc: [6, 2], desc: [2, 6] },
])("$sort 双向缺项后置，同价按名称排序", ({ sort, asc, desc }) => {
  const data = fixture();
  expect([...data.recycle.keys()]).toEqual([1, 2, 3, 4, 5, 6]);
  for (const [direction, expected] of [
    ["asc", asc],
    ["desc", desc],
  ] as const) {
    const rows = queryPrices(data, priceSearchSchema.parse({ sort, direction }));
    expect(rows.slice(0, 2).map(({ id }) => id)).toEqual(expected);
    expect(rows).toHaveLength(6);
  }
});

test("名称与拼音匹配，精确定位取交集并在切页签时保留", () => {
  const data = fixture();
  const search = priceSearchSchema.parse({
    q: "hubandie",
    item: 3,
    sort: "gelian:3",
    direction: "desc",
  });
  expect(queryPrices(data, search).map(({ id }) => id)).toEqual([3]);
  expect(queryPrices(data, { ...search, q: "蒸海鲜" })).toEqual([]);
  expect(
    queryPrices(data, { ...search, q: "蒸海鲜", item: undefined }).map(({ id }) => id),
  ).toEqual([5]);
  const next = switchPriceView(search, "buy");
  expect(next).toEqual({ view: "buy", q: "hubandie", item: 3, sort: "name", direction: "asc" });
  expect(queryPrices(data, next)).toEqual([]);
  expect(resolvePriceSearch(data, { ...search, item: 999 }).item).toBeUndefined();
});

test("URL 保留有效排序，跨页签和未知排序回到名称升序", () => {
  const data = fixture();
  const root = createRootRoute();
  const prices = createRoute({
    getParentRoute: () => root,
    path: "/prices",
    validateSearch: priceSearchSchema,
    search: { middlewares: [compactPriceSearch] },
  });
  const router = createRouter({
    history: createMemoryHistory(),
    routeTree: root.addChildren([prices]),
  });
  const search = priceSearchSchema.parse({
    view: "buy",
    q: "粉白",
    item: 1,
    sort: "purchase:200003",
    direction: "desc",
  });
  const location = router.buildLocation({ to: "/prices", search, _includeValidateSearch: true });
  expect(priceSearchSchema.parse(location.search)).toEqual(search);
  expect(
    router.buildLocation({
      to: "/prices",
      search: { sort: "unknown", direction: "desc" },
      _includeValidateSearch: true,
    }).href,
  ).toBe("/prices");
  expect(
    priceSearchSchema.parse({ view: "buy", sort: "gelian:3", direction: "desc" }),
  ).toMatchObject({ sort: "name", direction: "asc" });
  expect(resolvePriceSearch(data, { ...search, sort: "purchase:200006" })).toMatchObject({
    sort: "name",
    direction: "asc",
  });
});
