import { expect, test } from "vite-plus/test";
import { emptyDataset } from "@loomix/schema/dataset";
import { buildSearchIndex } from "@loomix/schema/website-resources";
import { omnidexEntryDetail } from "@/features/omnidex/entry-detail/model";
import { omnidexDetailFixture } from "@/features/omnidex/data/fixture";
import { fixtureContext, fixtureSource, imageIndexFixture } from "@/features/omnidex/data/fixture";
import { groupDyeingCosts, utilityDyeingUses, utilityPaymentShops } from "./utility-uses";

test("道具同时提供染发和支付关系，并以原 ID 进入杂物详情和全站搜索", () => {
  const dataset = emptyDataset(fixtureContext, fixtureSource);
  const common = {
    image: null,
    description: null,
    rarity: null,
    tagIds: [],
    acquisitionHints: null,
  };
  dataset.catalog.items = [
    { ...common, id: 11, name: "花签", kind: "utilityItem" },
    { id: 12, name: "货品", description: null, image: null, kind: "reference" },
    { ...common, id: 13, name: "材料", kind: "material" },
  ];
  dataset.catalog.shops = [{ id: "glennsGoods", name: "格连商店" }];
  dataset.catalog.purchaseOffers = [
    {
      id: "glennsGoods:1",
      shopId: "glennsGoods",
      deliveredItemId: 12,
      currencyItemId: 11,
      price: { kind: "dailyPurchaseCount", entries: [{ purchasedToday: 0, amount: 3 }] },
    },
    {
      id: "glennsGoods:2",
      shopId: "glennsGoods",
      deliveredItemId: 11,
      currencyItemId: 12,
      price: { kind: "fixed", amount: 7 },
    },
  ];
  dataset.hairDyeing.colorGroups = [
    {
      id: 21,
      name: "青色系",
      colorBlockIds: [],
      displayColor: [0, 60, 10, 255],
      icon: null,
      unlock: {
        mode: "partial",
        sort: 1,
        flowerMatchEnabled: false,
        unlockCost: { itemId: 11, quantity: 4 },
        dyeCost: { itemId: 11, quantity: 2 },
      },
    },
  ];

  const { catalog, gameplayTags } = dataset;
  const data = omnidexDetailFixture(catalog, imageIndexFixture(catalog), gameplayTags);
  expect(data.view.miscellaneous.map(({ id }) => id)).toEqual([13]);
  expect(data.view.utilityItems.map(({ id }) => id)).toEqual([11]);
  expect(data.view.purchaseQuotes.has(12)).toBe(false);
  expect(data.view.purchaseQuotes.get(11)?.[0]?.prices[0]?.priceLabel).toBe("7 货品");
  expect(omnidexEntryDetail(data, 11)).toMatchObject({
    category: "miscellaneous",
    detail: { record: { id: 11 } },
    paymentShops: [],
  });
  expect(utilityDyeingUses(dataset.hairDyeing, 11)).toEqual([
    { groupId: 21, name: "青色系", field: "unlockCost", quantity: 4 },
    { groupId: 21, name: "青色系", field: "dyeCost", quantity: 2 },
  ]);
  expect(buildSearchIndex(dataset)).toContainEqual({
    kind: "item",
    itemKind: "utilityItem",
    id: 11,
    name: "花签",
  });
});

test("染发用途按操作和用量分组，重复的显示名只列一次", () => {
  const costs = groupDyeingCosts([
    { groupId: 1, name: "炫彩", field: "unlockCost", quantity: 1 },
    { groupId: 2, name: "炫彩", field: "unlockCost", quantity: 1 },
    { groupId: 3, name: "青色", field: "unlockCost", quantity: 1 },
    { groupId: 4, name: null, field: "unlockCost", quantity: 2 },
    { groupId: 3, name: "青色", field: "dyeCost", quantity: 1 },
  ]);
  expect([...costs.values()]).toEqual([
    { field: "unlockCost", quantity: 1, names: new Set(["炫彩", "青色"]) },
    { field: "unlockCost", quantity: 2, names: new Set([null]) },
    { field: "dyeCost", quantity: 1, names: new Set(["青色"]) },
  ]);
});

test("支付道具只链接有正式商品接受该货币的店铺，每家店只出现一次", () => {
  const { catalog } = emptyDataset(fixtureContext, fixtureSource);
  const common = {
    image: null,
    description: null,
    rarity: null,
    tagIds: [],
    acquisitionHints: null,
  };
  catalog.items = [
    { ...common, id: 11, name: "碎钱", kind: "utilityItem" },
    { ...common, id: 12, name: "矮柜", kind: "material" },
    {
      ...common,
      id: 13,
      name: "外观解锁卡",
      kind: "appearanceUnlockCard",
      unlocksAppearanceId: 15,
      front: null,
    },
    { id: 14, name: "未收录优惠券", description: null, image: null, kind: "reference" },
    { ...common, id: 15, name: "发型", kind: "appearance", hairstyle: true },
  ];
  catalog.shops = [
    { id: "glennsGoods", name: "格连商店" },
    { id: "loomixMart", name: "络米电视购" },
    { id: "giftarium", name: "万礼馆" },
  ];
  const offer = {
    shopId: "glennsGoods",
    deliveredItemId: 12,
    currencyItemId: 11,
  } as const;
  catalog.purchaseOffers = [
    { ...offer, id: "glennsGoods:1", price: { kind: "fixed", amount: 260 } },
    { ...offer, id: "glennsGoods:2", price: { kind: "fixed", amount: 300 } },
    {
      ...offer,
      id: "loomixMart:5",
      shopId: "loomixMart",
      deliveredItemId: 13,
      price: {
        kind: "dailyPurchaseCount",
        entries: [{ purchasedToday: 0, amount: 100 }],
      },
    },
    {
      ...offer,
      id: "giftarium:6",
      shopId: "giftarium",
      deliveredItemId: 14,
      price: { kind: "fixed", amount: 0 },
    },
  ];

  expect(utilityPaymentShops(catalog, 11).map(({ id }) => id)).toEqual([
    "glennsGoods",
    "loomixMart",
  ]);
  expect(utilityPaymentShops(catalog, 12)).toEqual([]);
});
