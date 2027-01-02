import { verifyMarketSelection } from "@loomix/resources/market-index";
import { dailyShopCurrency, shopMarketCategory } from "@/features/market/selection";
import { itemLocation } from "@/features/omnidex/entry-location";
import { shopGuides } from "./guides";
import { createGameplayTagIndex } from "@loomix/schema/gameplay-tags";
import type {
  CookingRecipe,
  PurchaseOffer,
  SellPrice,
  SellPriceValue,
} from "@loomix/schema/catalog";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { expect, test } from "vite-plus/test";
import { catalogFixture, imageIndexFixture } from "@/features/omnidex/data/fixture";
import { indexPurchaseQuotes } from "@/features/omnidex/data/purchase-quotes";
import { buildShopData, selectShop } from "./data";
import { defaultShopId, purchaseShopLocation, shopIdFromPath, shopLocation } from "./location";
import { itemSellQuotes, purchaseSourceLabels } from "./quotes";
import {
  compactShopSearch,
  queryShopPrices,
  resolveShopSearch,
  selectedShopQuote,
  shopFilterOptions,
  shopQuoteChange,
  shopSearchSchema,
  shopSortOptions,
} from "./query";

const tags = createGameplayTagIndex([
  { id: 850176971, internalName: "发型", displayName: "发型", parentId: null },
]);
test("格连教程按当前品类收窄，避免向无关店铺推荐菜市和菜价", () => {
  const pages = (...args: Parameters<typeof shopGuides>) =>
    shopGuides(...args).map((page) => page.id);
  expect(pages("glennsGoods", "plants")).toEqual([33, 311, 313, 315, 28]);
  expect(pages("glennsGoods", "dishes")).toEqual([33, 49]);
  expect(pages("glennsGoods", "furniture")).toEqual([33]);
  expect(shopGuides("neighborWardrobe", "")).toMatchObject([{ id: 348, article: true }]);
  expect(pages("loomixMart", "")).toEqual([]);
  expect(pages("giftarium", "")).toEqual([]);
});

function glennsSell(itemId: number, price: SellPriceValue): SellPrice {
  return {
    id: `glennsGoods:${itemId}`,
    shopId: "glennsGoods",
    itemId,
    currencyItemId: 200002,
    price,
  };
}

function cookingFixture(slots: CookingRecipe["slots"]): CookingRecipe {
  return {
    difficultyId: null,
    cookwareId: null,
    difficulty: null,
    cookware: null,
    unlockCondition: null,
    tastes: null,
    chanceSource: null,
    slots,
  };
}

function fixture() {
  const { catalog } = catalogFixture({}, [
    { kind: "furniture", id: 1, name: "粉白陶瓷杯" },
    { kind: "clothing", id: 2, name: "露草农服", omnidexTab: { id: 504, label: "上装" } },
    { kind: "creature", id: 3, name: "虎斑蝶" },
    { kind: "creature", id: 4, name: "金翅雀鲷" },
    { kind: "dish", id: 5, name: "蒸海鲜" },
    { kind: "material", id: 6, name: "每日兑换券" },
    { kind: "reference", id: 7, name: "测试礼券" },
    { kind: "neighborOutfit", id: 8, name: "友邻秋日外套", category: "上装", neighborId: 10 },
    { kind: "appearance", id: 9, name: "早春卷发", category: "发型", tagIds: [850176971] },
    { kind: "material", id: 200002, name: "碎钱" },
    { kind: "reference", id: 200003, name: "足迹" },
    { kind: "reference", id: 200014, name: "友邻服饰币" },
  ]);
  catalog.shops.push(
    {
      id: "glennsGoods",
      name: "格连商店",
      tabs: [
        { id: 3, name: "服饰家居" },
        { id: 5, name: "备忘所需" },
      ],
    },
    { id: "neighborWardrobe", name: "友邻衣橱" },
    { id: "galacticBazaar", name: "星空街市" },
  );
  catalog.cookingMastery.push(
    { id: 1, saleBonusBasisPoints: null },
    { id: 2, saleBonusBasisPoints: 2000 },
  );
  catalog.sellPrices.push(
    glennsSell(1, { kind: "base", amount: 24 }),
    glennsSell(2, { kind: "base", amount: 17 }),
    glennsSell(3, { kind: "creatureStars", amounts: [16, 18, 21] }),
    glennsSell(4, { kind: "creatureStars", amounts: [15, 17, 20] }),
    glennsSell(5, { kind: "ingredients" }),
    {
      id: "neighborWardrobe:2",
      itemId: 2,
      shopId: "neighborWardrobe",
      currencyItemId: 200014,
      price: { kind: "base", amount: 500 },
    },
  );
  const cup: PurchaseOffer = {
    id: "glennsGoods:cup",
    shopId: "glennsGoods",
    deliveredItemId: 1,
    currencyItemId: 200002,
    price: { kind: "fixed", amount: 60 },
    sources: [{ kind: "fixedShelf", shopLevel: 1, onDisplay: false, tabIds: [5] }],
  };
  catalog.purchaseOffers.push(
    cup,
    { ...cup, id: "glennsGoods:duplicate" },
    { ...cup, id: "glennsGoods:note", note: "任务/限时货架" },
    {
      ...cup,
      id: "glennsGoods:full",
      price: { kind: "fixed", amount: 120 },
      sources: [
        { kind: "dailyRefresh", shopLevel: 1, onDisplay: false, tabIds: [3] },
        { kind: "dailyRefresh", shopLevel: 2, onDisplay: true, tabIds: [] },
        { kind: "dailyRefresh", shopLevel: 3, onDisplay: true, tabIds: [] },
      ],
    },
    {
      ...cup,
      id: "glennsGoods:footprints",
      currencyItemId: 200003,
      price: { kind: "fixed", amount: 15 },
    },
    { ...cup, id: "glennsGoods:shirt", deliveredItemId: 2, price: { kind: "fixed", amount: 0 } },
    {
      ...cup,
      id: "glennsGoods:shirt-full",
      deliveredItemId: 2,
      price: { kind: "fixed", amount: 140 },
    },
    {
      ...cup,
      id: "glennsGoods:ticket",
      deliveredItemId: 6,
      price: {
        kind: "dailyPurchaseCount",
        entries: [
          { purchasedToday: 0, amount: 90 },
          { purchasedToday: 1, amount: 150 },
          { purchasedToday: 2, amount: 10 },
        ],
      },
    },
    { ...cup, id: "galacticBazaar:test", shopId: "galacticBazaar", deliveredItemId: 7 },
  );
  const data = buildShopData(catalog, imageIndexFixture(catalog), tags);
  return { catalog, data, glenns: selectShop(data, defaultShopId)! };
}

test("各商店按物品 ID 保留季标和兑换入口，同名友邻款独立判断", () => {
  const { catalog } = fixture();
  const neighbor = catalog.items.find(({ id }) => id === 8)!;
  neighbor.name = "露草农服";
  catalog.sellPrices.push(glennsSell(neighbor.id, { kind: "base", amount: 10 }));
  const mark = { id: 1, name: "沐雪季", image: null, exchange: { neighborId: 10, keepsakeId: 12 } };
  const seasons = new Map([[2, [mark]]]);
  const data = buildShopData(catalog, imageIndexFixture(catalog), tags, undefined, seasons);
  const glenns = selectShop(data, defaultShopId)!;
  expect(glenns.rowsByItemId.get(2)?.themeSeasons).toEqual([mark]);
  expect(glenns.rowsByItemId.get(8)).toMatchObject({ name: "露草农服" });
  expect(glenns.rowsByItemId.get(8)?.themeSeasons).toBeUndefined();
  expect(selectShop(data, "neighborWardrobe")?.rowsByItemId.get(2)?.themeSeasons).toEqual([mark]);
});

test("合并店内购买与出售，同时保留同一物品在其他店的价格", () => {
  const { catalog, data, glenns } = fixture();
  expect(data.visibleShops.map(({ id }) => id)).toEqual(["glennsGoods", "neighborWardrobe"]);
  expect(selectShop(data, "galacticBazaar")).toBeUndefined();
  expect(glenns.rowsByItemId.size).toBe(6);
  expect(glenns.rowsByItemId.get(1)?.purchase).toMatchObject([
    { id: "glennsGoods:cup", note: undefined },
    { id: "glennsGoods:full" },
    { id: "glennsGoods:footprints" },
  ]);
  expect(
    glenns.rowsByItemId
      .get(1)
      ?.purchase.map(({ sources }) => purchaseSourceLabels(glenns.shop, sources)),
  ).toEqual([
    ["固定货架 · 1 级 · 备忘所需"],
    ["每日刷新 · 1 级 · 服饰家居", "每日刷新 · 2–3 级 · 店内陈列"],
    ["固定货架 · 1 级 · 备忘所需"],
  ]);
  expect(glenns.rowsByItemId.get(1)?.sell?.price).toEqual({ kind: "base", amount: 24 });
  expect(glenns.rowsByItemId.get(1)?.purchase.at(-1)?.currency.name).toBe("足迹");
  expect(indexPurchaseQuotes(catalog, () => null).get(1)?.[0]?.prices).toEqual(
    expect.arrayContaining([expect.objectContaining({ priceLabel: "15 足迹" })]),
  );
  const wardrobe = selectShop(data, "neighborWardrobe")!;
  expect(wardrobe.hasPurchase).toBe(false);
  expect(wardrobe.rowsByItemId.get(2)?.sell?.currency.name).toBe("友邻服饰币");
  expect(itemSellQuotes(catalog, 2, () => null).map(({ shop }) => shop.id)).toEqual([
    "glennsGoods",
    "neighborWardrobe",
  ]);
});

test.each([
  {
    candidates: [3, 4, 7, 9],
    expected: {
      kind: "ingredients",
      range: {
        min: 32,
        max: 46,
        partial: true,
        masteryBonuses: [null, 2000],
        slots: [
          { min: 17, max: 17 },
          { min: 15, max: 21 },
        ],
      },
    },
  },
  {
    candidates: [3, 4],
    expected: {
      kind: "ingredients",
      range: {
        min: 32,
        max: 46,
        partial: false,
        masteryBonuses: [null, 2000],
        slots: [
          { min: 17, max: 17 },
          { min: 15, max: 21 },
        ],
      },
    },
  },
  { candidates: [7, 9], expected: { kind: "ingredients" } },
  { candidates: [], expected: { kind: "ingredients" } },
  { candidates: null, expected: { kind: "ingredients" } },
])("商店与详情按候选食材 $candidates 生成相同的菜肴出售价", ({ candidates, expected }) => {
  const { catalog } = fixture();
  const dish = catalog.items.find(({ id }) => id === 5);
  if (dish?.kind !== "dish") throw new Error("缺少测试菜肴");
  dish.cookingRecipe =
    candidates &&
    cookingFixture(
      candidates.length
        ? [
            { position: 1, kind: "item", itemId: 2 },
            {
              position: 2,
              kind: "tags",
              expression: { kind: "tag", tagId: 1 },
              itemIds: candidates,
            },
          ]
        : [],
    );
  catalog.sellPrices.push({
    id: "neighborWardrobe:9",
    shopId: "neighborWardrobe",
    itemId: 9,
    currencyItemId: 200014,
    price: { kind: "base", amount: 500 },
  });

  const data = buildShopData(catalog, imageIndexFixture(catalog), tags);
  expect(selectShop(data, defaultShopId)?.rowsByItemId.get(5)?.sell?.price).toEqual(expected);
  const quotes = itemSellQuotes(catalog, 5, () => null);
  expect(quotes).toMatchObject([{ price: expected }]);
});

test("菜价按实际熟练度配置计算并在求和后四舍五入", () => {
  const { catalog } = fixture();
  const dish = catalog.items.find(({ id }) => id === 5);
  if (dish?.kind !== "dish") throw new Error("缺少测试菜肴");
  dish.cookingRecipe = cookingFixture([{ kind: "item", position: 1, itemId: 4 }]);
  catalog.cookingMastery = [
    { id: 1, saleBonusBasisPoints: null },
    { id: 2, saleBonusBasisPoints: 1250 },
  ];
  expect(itemSellQuotes(catalog, 5, () => null)[0]?.price).toMatchObject({
    kind: "ingredients",
    range: { min: 15, max: 23, masteryBonuses: [null, 1250], partial: false },
  });
});

test("衣橱按页签、部位与外观标签区分同名分类，并与穿戴对象取交集", () => {
  const { catalog } = fixture();
  for (const item of [2, 8, 9]) {
    catalog.purchaseOffers.push({
      id: `neighborWardrobe:${item}`,
      shopId: "neighborWardrobe",
      deliveredItemId: item,
      currencyItemId: 200014,
      price: { kind: "fixed", amount: 500 },
    });
  }
  const wardrobe = selectShop(
    buildShopData(catalog, imageIndexFixture(catalog), tags),
    "neighborWardrobe",
  )!;
  const filters = shopFilterOptions(wardrobe);
  expect(filters.categories.map(({ value }) => value).sort()).toEqual([
    "slot-5",
    "tab-504",
    "tag-850176971",
  ]);
  expect(filters.quotes).toEqual([]);
  expect(filters.wearers.map(({ value }) => value)).toEqual(["player", "neighbor"]);
  expect(wardrobe.rowsByItemId.get(2)?.clothing).toEqual({
    category: { value: "tab-504", label: "上装" },
    wearer: "player",
  });
  expect(wardrobe.rowsByItemId.get(8)?.clothing).toEqual({
    category: { value: "slot-5", label: "上装" },
    wearer: "neighbor",
  });
  expect(wardrobe.rowsByItemId.get(9)?.clothing).toEqual({
    category: { value: "tag-850176971", label: "发型" },
    wearer: "player",
  });

  const search = resolveShopSearch(
    shopSearchSchema.parse({ category: "slot-5", quote: "purchase" }),
    shopSortOptions(wardrobe),
    filters,
  );
  expect(search.quote).toBe("");
  expect(queryShopPrices(wardrobe, search).rows.map((row) => row.id)).toEqual([8]);
  const conflicting = queryShopPrices(wardrobe, { ...search, wearer: "player" });
  expect(conflicting.rows).toEqual([]);
  expect(conflicting.counts.wearer.get("neighbor")).toBe(1);
  expect(conflicting.counts.category.get("tab-504")).toBe(1);
  expect(
    queryShopPrices(wardrobe, { ...search, wearer: "player", category: "tab-504" }).rows.map(
      (row) => row.id,
    ),
  ).toEqual([2]);
  expect(queryShopPrices(wardrobe, { ...search, wearer: "neighbor" }).rows).toEqual([
    wardrobe.rowsByItemId.get(8),
  ]);
  expect(queryShopPrices(wardrobe, { ...search, wearer: "neighbor", q: "露草" }).rows).toEqual([]);
  expect(
    resolveShopSearch(
      shopSearchSchema.parse({ category: "plants", wearer: "neighbor" }),
      shopSortOptions(wardrobe),
      filters,
    ),
  ).toMatchObject({ category: "", wearer: "neighbor" });
});

test("无价格的默认商店仍可打开", () => {
  const { catalog } = fixture();
  const empty = buildShopData(
    { ...catalog, purchaseOffers: [], sellPrices: [] },
    imageIndexFixture(catalog),
    tags,
  );
  expect(selectShop(empty, defaultShopId)?.rowsByItemId.size).toBe(0);
  expect(empty.visibleShops.map(({ id }) => id)).toEqual([defaultShopId]);
});

test("正式卡片沿用图鉴卡面和章节链接，报价保留在卡片自身", () => {
  const { catalog } = catalogFixture({}, [
    { kind: "reference", id: 1, name: "礼帽魔术券" },
    {
      kind: "inspoCard",
      id: 2,
      name: "创想卡",
      inspoBoxId: null,
      craftingRecipe: { productItemId: 6, craftingMaterials: null },
      front: { background: { assetId: "inspo-frame", variant: "card-background" } },
      rarity: 2,
    },
    {
      kind: "appearanceUnlockCard",
      id: 3,
      name: "外观解锁卡",
      unlocksAppearanceId: 7,
      front: { background: { assetId: "appearance-frame", variant: "card-background" } },
    },
    {
      kind: "cookingRecipeItem",
      id: 4,
      name: "蒸海鲜菜谱",
      dishId: 8,
      front: { background: { assetId: "recipe", variant: "card-background" } },
    },
    { kind: "material", id: 5, name: "未报价物品" },
    {
      kind: "furniture",
      id: 6,
      name: "庭院柚木桥",
      image: { assetId: "bridge", variant: "icon" },
    },
    {
      kind: "appearance",
      id: 7,
      name: "淑女双卷",
      image: { assetId: "hairstyle", variant: "icon" },
    },
    {
      kind: "dish",
      id: 8,
      name: "蒸海鲜",
      image: { assetId: "dish", variant: "icon" },
      cookingRecipe: {
        cookware: null,
        cookwareId: null,
        difficulty: null,
        difficultyId: null,
        unlockCondition: null,
        tastes: null,
        slots: [],
        chanceSource: null,
      },
    },
    {
      kind: "appearanceUnlockCard",
      id: 9,
      name: "旧版外观解锁卡",
      unlocksAppearanceId: 7,
      front: null,
    },
    { kind: "material", id: 200002, name: "碎钱" },
  ]);
  catalog.shops.push({ id: defaultShopId, name: "格连商店" });
  for (const id of [1, 2, 3, 4, 9]) {
    catalog.purchaseOffers.push({
      id: `glennsGoods:${id}`,
      shopId: defaultShopId,
      deliveredItemId: id,
      currencyItemId: 200002,
      price: { kind: "fixed", amount: 60 },
    });
  }
  catalog.sellPrices.push(...[2, 3, 4].map((id) => glennsSell(id, { kind: "base", amount: 24 })));
  const shop = selectShop(buildShopData(catalog, imageIndexFixture(catalog), tags), defaultShopId)!;
  const { rowsByItemId } = shop;
  expect(
    queryShopPrices(
      shop,
      shopSearchSchema.parse({ q: "淑女双卷", sort: "purchase:200002" }),
    ).rows.map((row) => row.id),
  ).toEqual([3, 9]);
  for (const direction of ["asc", "desc"])
    expect(
      queryShopPrices(
        shop,
        shopSearchSchema.parse({ sort: "purchase:200002", direction }),
      ).rows.map((row) => row.id),
    ).toEqual([2, 3, 4, 9]);
  expect([...rowsByItemId.keys()]).toEqual([2, 3, 4, 9]);
  expect(
    [...rowsByItemId.values()].map((row) => ({ ...row, location: itemLocation(row) })),
  ).toMatchObject([
    {
      hasDetail: false,
      purchase: [{ price: { kind: "fixed", amount: 60 } }],
      sell: { price: { kind: "base", amount: 24 } },
      card: {
        face: {
          background: { file: "inspo-frame", width: 256, height: 256 },
          foreground: "bridge",
        },
      },
      location: { to: "/omnidex/$id", params: { id: "6" }, hash: "inspo-cards" },
    },
    {
      hasDetail: false,
      card: {
        face: { background: { file: "appearance-frame" }, foreground: "hairstyle" },
      },
      location: { to: "/omnidex/$id", params: { id: "7" }, hash: "appearance-unlock-cards" },
    },
    {
      hasDetail: false,
      card: {
        face: { background: { file: "recipe" }, foreground: "dish" },
      },
      location: { to: "/omnidex/$id", params: { id: "8" }, hash: "cooking-recipe-cards" },
    },
    {
      hasDetail: false,
      card: {
        face: { background: { file: "appearance-frame" }, foreground: "hairstyle" },
      },
      location: { to: "/omnidex/$id", params: { id: "7" }, hash: "appearance-unlock-cards" },
    },
  ]);
});

test.each([
  { sort: "purchase:200002", asc: [2, 6, 1], desc: [6, 2, 1], missing: [3, 4, 5] },
  { sort: "purchase:200003", asc: [1], desc: [1], missing: [2, 3, 4, 5, 6] },
  { sort: "sell:base", asc: [4, 3, 2, 1], desc: [1, 3, 4, 2], missing: [5, 6] },
])("$sort 升序按最低价、降序按最高价，无对应金额的行置后", ({ sort, asc, desc, missing }) => {
  const { glenns } = fixture();
  const options = shopSortOptions(glenns);
  for (const [direction, order] of [
    ["asc", asc],
    ["desc", desc],
  ] as const) {
    const search = resolveShopSearch(
      shopSearchSchema.parse({ sort, direction }),
      options,
      shopFilterOptions(glenns),
    );
    const ids = queryShopPrices(glenns, search).rows.map(({ id }) => id);
    expect(ids.slice(0, order.length)).toEqual(order);
    expect(ids.slice(order.length).sort((left, right) => left - right)).toEqual(missing);
  }
});

test("菜肴出售区间按对应方向的端点排序", () => {
  const { catalog } = fixture();
  const dish = catalog.items.find(({ id }) => id === 5);
  if (dish?.kind !== "dish") throw new Error("缺少测试菜肴");
  dish.cookingRecipe = cookingFixture([{ position: 1, kind: "item", itemId: 3 }]);
  const glenns = selectShop(
    buildShopData(catalog, imageIndexFixture(catalog), tags),
    defaultShopId,
  )!;
  for (const [direction, expected] of [
    ["asc", [4, 3, 5, 2, 1, 6]],
    ["desc", [5, 1, 3, 4, 2, 6]],
  ] as const) {
    const search = shopSearchSchema.parse({ sort: "sell:base", direction });
    expect(queryShopPrices(glenns, search).rows.map(({ id }) => id)).toEqual(expected);
  }
});

test.each([
  { kind: "creatureStars", sort: "sell:base" },
  { kind: "ingredients", sort: undefined },
])("只有 $kind 出售价时的排序依据", ({ kind, sort }) => {
  const { catalog } = fixture();
  catalog.sellPrices = catalog.sellPrices.filter(({ price }) => price.kind === kind);
  const glenns = selectShop(
    buildShopData(catalog, imageIndexFixture(catalog), tags),
    defaultShopId,
  )!;
  expect(shopSortOptions(glenns).sell).toBe(sort);
});

test("支持拼音和物品名查询，无匹配报价时返回空结果，当前商店校验排序", () => {
  const { data, glenns } = fixture();
  const wardrobe = selectShop(data, "neighborWardrobe")!;
  expect(
    queryShopPrices(glenns, shopSearchSchema.parse({ q: "fb" })).rows.map(({ id }) => id),
  ).toEqual([1]);
  expect(
    queryShopPrices(glenns, shopSearchSchema.parse({ q: "粉白陶瓷杯" })).rows.map(({ id }) => id),
  ).toEqual([1]);
  expect(queryShopPrices(wardrobe, shopSearchSchema.parse({ q: "粉白陶瓷杯" })).rows).toEqual([]);
  expect(
    resolveShopSearch(
      shopSearchSchema.parse({ sort: "purchase:200002", direction: "desc" }),
      shopSortOptions(wardrobe),
      shopFilterOptions(wardrobe),
    ),
  ).toMatchObject({ sort: "name", direction: "asc" });
});

test("格连每日刷新的礼盒、道路解锁沿用市集家具分类，固定品和非市集分类不参与", () => {
  const { glenns } = fixture();
  const daily = glenns.rowsByItemId.get(1)!;
  for (const category of ["construction", "miscellaneous", "furniture"] as const)
    expect(shopMarketCategory({ ...daily, category })).toBe("furniture");
  expect(shopMarketCategory({ ...daily, category: "clothing" })).toBe("clothing");
  expect(shopMarketCategory({ ...daily, category: "plants" })).toBeUndefined();
  expect(shopMarketCategory({ ...daily, category: "miscellaneous", purchase: [] })).toBeUndefined();
});

test("市集索引和网站入口须双向匹配，发现漏项、错类或多余的物品即中止构建", () => {
  const daily = fixture().glenns.rowsByItemId.get(1)!;
  const index = new Map([[daily.id, { category: "furniture" as const }]]);
  expect(() =>
    verifyMarketSelection([{ ...daily, category: "construction" }], index),
  ).not.toThrow();
  expect(() => verifyMarketSelection([{ ...daily, category: "clothing" }], index)).toThrow(/分类/);
  expect(() => verifyMarketSelection([{ ...daily, category: "furniture" }], new Map())).toThrow(
    /分类/,
  );
  expect(() => verifyMarketSelection([{ ...daily, purchase: [] }], index)).toThrow(/缺少/);
});

test("市集筛选只匹配格连每日刷新商品，并与搜索和来源计数联动", () => {
  const { glenns, data } = fixture();
  const market = new Map([
    [1, { publisherCount: 2, withCodeCount: 0 }],
    [2, { publisherCount: 2, withCodeCount: 1 }],
    [3, { publisherCount: 4, withCodeCount: 3 }],
  ]);
  const posted = shopSearchSchema.parse({ market: "posted" });
  const coded = shopSearchSchema.parse({ market: "coded" });
  const result = queryShopPrices(glenns, posted, market);
  expect(result.rows.map((r) => r.id)).toEqual([1]);
  expect(result.counts.quote.get("")).toBe(1);
  expect(result.counts.category.get("furniture")).toBe(1);
  expect(queryShopPrices(glenns, coded, market).rows).toHaveLength(0);
  market.set(1, { publisherCount: 2, withCodeCount: 1 });
  expect(
    queryShopPrices(glenns, { ...coded, q: "fb", position: "display" }, market).rows.map(
      (r) => r.id,
    ),
  ).toEqual([1]);
  expect(queryShopPrices(glenns, { ...coded, q: "露草" }, market).rows).toHaveLength(0);
  expect(
    queryShopPrices(selectShop(data, "neighborWardrobe")!, coded, market).rows,
  ).not.toHaveLength(0);
});

test("格连仅提供在售表中出现的类别，条件叠加后保留完整报价", () => {
  const { glenns } = fixture();
  const filters = shopFilterOptions(glenns);
  expect(filters.categories.map(({ value }) => value)).toEqual([
    "furniture",
    "clothing",
    "creatures",
    "dishes",
    "miscellaneous",
  ]);
  expect(filters.quotes).toEqual([
    { value: "purchase", label: "有购入价" },
    { value: "dailyRefresh", label: "每日刷新" },
  ]);
  expect(filters.positions).toEqual([
    { value: "display", label: "店内陈列" },
    { value: "tab-3", label: "服饰家居" },
    { value: "tab-5", label: "备忘所需" },
  ]);

  const search = resolveShopSearch(
    shopSearchSchema.parse({ category: "furniture", quote: "purchase", q: "fb" }),
    shopSortOptions(glenns),
    filters,
  );
  expect(queryShopPrices(glenns, search).rows).toEqual([glenns.rowsByItemId.get(1)]);
  expect(queryShopPrices(glenns, { ...search, category: "creatures" }).rows).toEqual([]);
  expect(queryShopPrices(glenns, { ...search, q: "虎斑蝶" }).rows).toEqual([]);
});

test("商店筛选和报价提示都将客户端页签换行显示为空格", () => {
  const { glenns } = fixture();
  glenns.shop.tabs![1]!.name = "Đồ Cần\\nChuẩn Bị";
  const positions = shopFilterOptions(glenns).positions;
  expect(positions.find(({ value }) => value === "tab-5")?.label).toBe("Đồ Cần Chuẩn Bị");
  expect(
    purchaseSourceLabels(glenns.shop, glenns.rowsByItemId.get(1)!.purchase[0]!.sources),
  ).toEqual(["固定货架 · 1 级 · Đồ Cần Chuẩn Bị"]);
});

test("格连选中位置时默认显示有购入价，移除后只保留主动选择的范围", () => {
  const { glenns } = fixture();
  const display = shopSearchSchema.parse({ position: "display" });
  expect(selectedShopQuote(display)).toBe("purchase");
  expect(selectedShopQuote({ ...display, quote: "dailyRefresh" })).toBe("dailyRefresh");
  const { rows, counts } = queryShopPrices(glenns, display);
  expect(rows.map(({ id }) => id)).toEqual([1]);
  expect(counts.quote.get("")).toBe(6);
  expect(counts.quote.get("purchase")).toBe(1);
  expect(counts.quote.get("dailyRefresh")).toBe(1);

  const all = { ...display, position: "" };
  expect(selectedShopQuote(all)).toBe("");
  expect(queryShopPrices(glenns, all).rows).toHaveLength(6);
  const explicit = { ...display, ...shopQuoteChange("purchase"), position: "" };
  expect(selectedShopQuote(explicit)).toBe("purchase");
  expect(queryShopPrices(glenns, explicit).rows).toHaveLength(3);
});

test("格连选择全部时同时清除位置，保留类别、搜索和排序", () => {
  const { glenns } = fixture();
  const search = shopSearchSchema.parse({
    category: "creatures",
    q: "虎斑",
    quote: "dailyRefresh",
    position: "tab-5",
    sort: "sell:base",
    direction: "desc",
  });
  const { counts, rows } = queryShopPrices(glenns, search);
  expect(rows).toEqual([]);
  expect(counts.quote.get("")).toBe(1);
  const purchase = { ...search, ...shopQuoteChange("purchase") };
  expect(purchase).toMatchObject({ quote: "purchase", position: "tab-5" });
  const all = { ...purchase, ...shopQuoteChange("") };
  expect(all).toEqual({ ...search, quote: "", position: "" });
  expect(queryShopPrices(glenns, all).rows.map(({ id }) => id)).toEqual([3]);
});

test("格连按物品计数，查看范围与位置匹配同一报价来源，提示保留对应等级", () => {
  const { glenns } = fixture();
  const query = (params: Record<string, string>) =>
    queryShopPrices(glenns, shopSearchSchema.parse({ q: "粉白陶瓷杯", ...params }));
  const all = query({});
  expect(all.counts.quote).toEqual(
    new Map([
      ["", 1],
      ["purchase", 1],
      ["dailyRefresh", 1],
    ]),
  );
  expect(all.counts.position.get("display")).toBe(1);
  const daily = query({ quote: "dailyRefresh" });
  expect(daily.rows).toHaveLength(1);
  expect(daily.rows[0]?.purchase).toMatchObject([
    {
      price: { kind: "fixed", amount: 120 },
      sources: [
        { kind: "dailyRefresh", shopLevel: 1, onDisplay: false },
        { kind: "dailyRefresh", shopLevel: 2, onDisplay: true },
        { kind: "dailyRefresh", shopLevel: 3, onDisplay: true },
      ],
    },
  ]);
  expect(daily.counts.position).toEqual(
    new Map([
      ["", 1],
      ["tab-3", 1],
      ["display", 1],
    ]),
  );
  expect(daily.rows[0]?.sell?.price).toEqual({ kind: "base", amount: 24 });
  const display = query({ quote: "dailyRefresh", position: "display" });
  expect(purchaseSourceLabels(glenns.shop, display.rows[0]!.purchase[0]!.sources)).toEqual([
    "每日刷新 · 2–3 级 · 店内陈列",
  ]);
  const conflict = query({ quote: "dailyRefresh", position: "tab-5" });
  expect(conflict.rows).toEqual([]);
  expect(conflict.counts.quote.get("purchase")).toBe(1);
  expect(conflict.counts.position.get("tab-3")).toBe(1);
  expect(query({ position: "tab-5" }).rows[0]?.purchase.map(({ price }) => price)).toEqual([
    { kind: "fixed", amount: 60 },
    { kind: "fixed", amount: 15 },
  ]);
  expect(query({}).rows).toEqual(all.rows);
});

test("同价的固定与种子货架保留两种提示，按所选位置的报价排序和计数", () => {
  const { catalog } = fixture();
  catalog.purchaseOffers.push({
    id: "glennsGoods:seeds",
    shopId: "glennsGoods",
    deliveredItemId: 6,
    currencyItemId: 200002,
    price: { kind: "fixed", amount: 90 },
    sources: [
      { kind: "cropSeed", shopLevel: 2, onDisplay: false, tabIds: [3] },
      { kind: "fixedShelf", shopLevel: 2, onDisplay: false, tabIds: [3] },
    ],
  });
  const glenns = selectShop(
    buildShopData(catalog, imageIndexFixture(catalog), tags),
    defaultShopId,
  )!;
  expect(shopFilterOptions(glenns).quotes.map(({ value }) => value)).toEqual([
    "purchase",
    "dailyRefresh",
  ]);
  for (const [direction, expected] of [
    ["asc", [6, 1]],
    ["desc", [1, 6]],
  ] as const) {
    const search = shopSearchSchema.parse({
      position: "tab-3",
      sort: "purchase:200002",
      direction,
    });
    const { rows, counts } = queryShopPrices(glenns, search);
    expect(rows.map(({ id }) => id)).toEqual(expected);
    expect(counts.quote.get("purchase")).toBe(2);
    expect(counts.quote.get("dailyRefresh")).toBe(1);
    const seeds = rows.find(({ id }) => id === 6)!;
    expect(seeds.purchase).toHaveLength(1);
    expect(purchaseSourceLabels(glenns.shop, seeds.purchase[0]!.sources)).toEqual([
      "固定货架 · 2 级 · 服饰家居",
      "种子货架 · 2 级 · 服饰家居",
    ]);
  }
});

test("其他商店忽略不适用的条件", () => {
  const { glenns } = fixture();
  const other = { ...glenns, shop: { id: "loomixMart", name: "络米电视购" } } as const;
  const search = shopSearchSchema.parse({
    category: "clothing",
    quote: "purchase",
    position: "display",
    wearer: "player",
  });
  expect(
    resolveShopSearch(search, shopSortOptions(glenns), shopFilterOptions(glenns)),
  ).toMatchObject({ category: "clothing", quote: "purchase", wearer: "" });
  expect(resolveShopSearch(search, shopSortOptions(other), shopFilterOptions(other))).toMatchObject(
    { category: "", quote: "", position: "", wearer: "" },
  );
  expect(
    resolveShopSearch(
      shopSearchSchema.parse({ position: "tab-99", quote: "invalid" }),
      shopSortOptions(glenns),
      shopFilterOptions(glenns),
    ),
  ).toMatchObject({ quote: "", position: "" });
});

test("同一件商品有多家商店报价时，市集只取格连每日刷新报价的货币", () => {
  const { catalog } = fixture();
  const daily = catalog.purchaseOffers.find(({ id }) => id === "glennsGoods:full")!;
  const other = { ...daily, shopId: "neighborWardrobe", currencyItemId: 200014 } as const;
  catalog.purchaseOffers.unshift(
    { ...other, id: "neighborWardrobe:cup" },
    { ...other, id: "neighborWardrobe:shirt", deliveredItemId: 2 },
  );
  const quotes = indexPurchaseQuotes(catalog, () => null);
  expect(dailyShopCurrency(quotes.get(1)!)).toEqual({ name: "碎钱", image: null });
  expect(dailyShopCurrency(quotes.get(2)!)).toBeUndefined();
});

test("详情跳转格连商店时区分每日刷新和混合来源，保留完整报价", () => {
  const { catalog } = fixture();
  const neighbor = catalog.items.find(({ id }) => id === 8)!;
  neighbor.name = "露草农服";
  catalog.sellPrices.push(glennsSell(neighbor.id, { kind: "base", amount: 10 }));
  const glenns = selectShop(
    buildShopData(catalog, imageIndexFixture(catalog), tags),
    defaultShopId,
  )!;
  const quotes = indexPurchaseQuotes(catalog, () => null);
  const cup = quotes.get(1)![0]!;
  const shirt = quotes.get(2)![0]!;
  expect(purchaseShopLocation(cup.id, "粉白陶瓷杯", cup.prices).search).toEqual({
    q: "粉白陶瓷杯",
    quote: "purchase",
  });
  const daily = cup.prices.filter(({ sources }) =>
    sources.some(({ kind }) => kind === "dailyRefresh"),
  );
  expect(purchaseShopLocation(cup.id, "粉白陶瓷杯", daily).search).toEqual({
    q: "粉白陶瓷杯",
    quote: "dailyRefresh",
  });
  const buy = purchaseShopLocation(shirt.id, "露草农服", shirt.prices);
  expect(buy.search).toEqual({
    q: "露草农服",
    quote: "purchase",
  });
  const sell = shopLocation(shirt.id, "露草农服");
  expect(sell.search).toEqual({ q: "露草农服" });
  expect(
    queryShopPrices(glenns, shopSearchSchema.parse(buy.search)).rows.map(({ id }) => id),
  ).toEqual([2]);
  expect(
    queryShopPrices(glenns, shopSearchSchema.parse(sell.search)).rows.map(({ id }) => id),
  ).toEqual([2, 8]);
  expect(purchaseShopLocation("neighborWardrobe", "露草农服", shirt.prices).search).toEqual({
    q: "露草农服",
  });
});

test("商店 URL 校验与默认参数压缩", () => {
  const root = createRootRoute();
  const shops = createRoute({
    getParentRoute: () => root,
    path: "/shops/$shopSlug",
    validateSearch: shopSearchSchema,
    search: { middlewares: [compactShopSearch] },
  });
  const router = createRouter({
    routeTree: root.addChildren([shops]),
    history: createMemoryHistory(),
    search: { strict: true },
  });
  expect(
    router.buildLocation({ ...shopLocation(defaultShopId), _includeValidateSearch: true }).href,
  ).toBe("/shops/glenns-goods");
  expect(
    router.buildLocation({
      ...shopLocation("neighborWardrobe", "露草农服"),
      _includeValidateSearch: true,
    }).href,
  ).toBe(`/shops/neighbor-wardrobe?q=${encodeURIComponent("露草农服")}`);
  const crop = router.buildLocation({
    ...shopLocation(defaultShopId),
    search: {
      view: "crops",
      market: "coded",
      codes: true,
      crop: 120027,
      priceOrder: "asc",
      q: "old",
    },
    _includeValidateSearch: true,
  });
  expect(crop.search).toEqual({ view: "crops", crop: 120027, codes: true, priceOrder: "asc" });
  expect(
    shopSearchSchema.parse({
      view: "crops",
      market: "coded",
      page: 2,
      priceOrder: "desc",
      crop: -3,
    }),
  ).toEqual({ ...shopSearchSchema.parse({}), view: "crops" });
  expect(
    shopSearchSchema.parse({ priceOrder: "asc", codes: true, market: "posted", crop: 100 }),
  ).toEqual({ ...shopSearchSchema.parse({}), market: "posted" });
  const filtered = router.buildLocation({
    ...shopLocation(defaultShopId),
    search: { category: "furniture", quote: "purchase" },
    _includeValidateSearch: true,
  });
  expect(filtered.href).toBe("/shops/glenns-goods?category=furniture&quote=purchase");
  expect(shopSearchSchema.parse({ level: 2 })).toEqual(shopSearchSchema.parse({}));
  for (const quote of ["fixedShelf", "cropSeed"] as const) {
    const legacy = router.buildLocation({
      ...shopLocation(defaultShopId),
      search: { quote, position: "tab-3" },
      _includeValidateSearch: true,
    });
    expect(legacy.href).toBe("/shops/glenns-goods?quote=purchase&position=tab-3");
  }
  const display = router.buildLocation({
    ...shopLocation(defaultShopId),
    search: { quote: "dailyRefresh", position: "display" },
    _includeValidateSearch: true,
  });
  expect(display.href).toBe("/shops/glenns-goods?quote=dailyRefresh&position=display");
  expect(shopSearchSchema.parse(display.search)).toMatchObject({
    quote: "dailyRefresh",
    position: "display",
  });
  const wardrobe = router.buildLocation({
    ...shopLocation("neighborWardrobe"),
    search: { category: "slot-5", wearer: "neighbor" },
    _includeValidateSearch: true,
  });
  expect(wardrobe.href).toBe(`/shops/neighbor-wardrobe?category=slot-5&wearer=neighbor`);
  expect(shopIdFromPath("/shops/unknown")).toBeUndefined();
  expect(shopIdFromPath("/prices")).toBeUndefined();
  expect(shopSearchSchema.parse({ item: -1, sort: "sell:99", direction: "desc" })).toEqual({
    q: "",
    category: "",
    quote: "",
    position: "",
    wearer: "",
    sort: "name",
    direction: "asc",
  });
  expect(shopSearchSchema.parse({ sort: 99, direction: "desc" })).toMatchObject({
    sort: "name",
    direction: "asc",
  });
  expect(
    shopSearchSchema.parse({ quote: "sell", category: ["上装"], wearer: "invalid" }),
  ).toMatchObject({ category: "", quote: "", wearer: "" });
});
