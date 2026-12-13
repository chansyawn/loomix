import { itemLocation } from "@/features/omnidex/entry-location";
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
import { defaultShopId, shopIdFromPath, shopLocation } from "./location";
import { itemSellQuotes } from "./quotes";
import {
  compactShopSearch,
  queryShopPrices,
  resolveShopSearch,
  shopFilterOptions,
  shopSearchSchema,
  shopSortOptions,
} from "./query";

const tags = createGameplayTagIndex([
  { id: 850176971, internalName: "发型", displayName: "发型", parentId: null },
]);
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
    sources: [{ kind: "fixedShelf", tabIds: [5] }],
  };
  catalog.purchaseOffers.push(
    cup,
    { ...cup, id: "glennsGoods:duplicate", sources: [{ kind: "fixedShelf", tabIds: [] }] },
    { ...cup, id: "glennsGoods:note", note: "任务/限时货架" },
    {
      ...cup,
      id: "glennsGoods:full",
      price: { kind: "fixed", amount: 120 },
      sources: [{ kind: "dailyRefresh", tabIds: [3] }],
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

test("合并店内购买与出售，同时保留同一物品在其他店的价格", () => {
  const { catalog, data, glenns } = fixture();
  expect(data.visibleShops.map(({ id }) => id)).toEqual(["glennsGoods", "neighborWardrobe"]);
  expect(selectShop(data, "galacticBazaar")).toBeUndefined();
  expect(glenns.rowsByItemId.size).toBe(6);
  expect(glenns.rowsByItemId.get(1)?.purchase).toMatchObject([
    { id: "glennsGoods:cup", sourceLabels: ["固定货架 · 备忘所需"], note: undefined },
    { id: "glennsGoods:full", sourceLabels: ["每日刷新 · 服饰家居"] },
    { id: "glennsGoods:footprints" },
  ]);
  expect(glenns.rowsByItemId.get(1)?.sell?.price).toEqual({ kind: "base", amount: 24 });
  expect(glenns.rowsByItemId.get(1)?.purchase.at(-1)?.currency.name).toBe("足迹");
  expect(indexPurchaseQuotes(catalog, () => null).get(1)?.[0]?.prices).toEqual(
    expect.arrayContaining([expect.objectContaining({ priceLabel: "15 足迹" })]),
  );
  const wardrobe = selectShop(data, "neighborWardrobe")!;
  expect(wardrobe.hasPurchase).toBe(false);
  expect(wardrobe.rowsByItemId.get(2)?.sell?.currency.name).toBe("友邻服饰币");
  expect(
    itemSellQuotes(catalog.sellPrices, 2, catalog.shops, catalog.items, () => null).map(
      ({ shop }) => shop.id,
    ),
  ).toEqual(["glennsGoods", "neighborWardrobe"]);
});

test.each([
  {
    candidates: [3, 4, 7, 9],
    expected: {
      kind: "ingredients",
      estimate: {
        min: 32,
        max: 46,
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
  const quotes = itemSellQuotes(catalog.sellPrices, 5, catalog.shops, catalog.items, () => null);
  expect(quotes).toMatchObject([{ price: expected }]);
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
  expect(filters.quotes.map(({ value }) => value)).toEqual(["purchase"]);

  const search = resolveShopSearch(
    shopSearchSchema.parse({ category: "furniture", quote: "purchase", q: "fb" }),
    shopSortOptions(glenns),
    filters,
  );
  expect(queryShopPrices(glenns, search).rows).toEqual([glenns.rowsByItemId.get(1)]);
  expect(queryShopPrices(glenns, { ...search, category: "creatures" }).rows).toEqual([]);
  expect(queryShopPrices(glenns, { ...search, q: "虎斑蝶" }).rows).toEqual([]);
});

test("其他商店忽略不适用的条件", () => {
  const { glenns } = fixture();
  const other = { ...glenns, shop: { id: "loomixMart", name: "络米电视购" } } as const;
  const search = shopSearchSchema.parse({
    category: "clothing",
    quote: "purchase",
    wearer: "player",
  });
  expect(
    resolveShopSearch(search, shopSortOptions(glenns), shopFilterOptions(glenns)),
  ).toMatchObject({ category: "clothing", quote: "purchase", wearer: "" });
  expect(resolveShopSearch(search, shopSortOptions(other), shopFilterOptions(other))).toMatchObject(
    { category: "", quote: "", wearer: "" },
  );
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
  const filtered = router.buildLocation({
    ...shopLocation(defaultShopId),
    search: { category: "furniture", quote: "purchase" },
    _includeValidateSearch: true,
  });
  expect(filtered.href).toBe("/shops/glenns-goods?category=furniture&quote=purchase");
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
