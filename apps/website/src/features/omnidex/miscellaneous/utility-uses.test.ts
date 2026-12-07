import { expect, test } from "vite-plus/test";
import { emptyDataset } from "@loomix/schema/dataset";
import { buildSearchIndex } from "@loomix/schema/website-resources";
import { catalogEntryDetail } from "../entry-detail/catalog-entry-detail";
import { catalogDetailFixture } from "../data/fixture";
import { fixtureContext, fixtureSource, imageIndexFixture } from "../data/fixture";
import { utilityDyeingUses, utilityPaymentUses } from "./utility-uses";

test("道具同时提供染发和支付关系，并以原 ID 进入杂物详情和全站搜索", () => {
  const dataset = emptyDataset(fixtureContext, fixtureSource);
  const common = {
    image: null,
    description: null,
    quality: null,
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
  const data = catalogDetailFixture(catalog, imageIndexFixture(catalog), gameplayTags);
  expect(data.view.miscellaneous.map(({ id }) => id)).toEqual([13]);
  expect(data.view.utilityItems.map(({ id }) => id)).toEqual([11]);
  expect(data.view.purchaseQuotes.has(12)).toBe(false);
  expect(data.view.purchaseQuotes.get(11)?.[0]?.prices[0]?.priceLabel).toBe("7 货品");
  expect(catalogEntryDetail(data, 11)).toMatchObject({
    category: "miscellaneous",
    detail: { record: { id: 11 } },
    payments: null,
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

test("货币报价按正式物品合并，常规最低价保留为排序值", () => {
  const { catalog } = emptyDataset(fixtureContext, fixtureSource);
  const common = {
    image: null,
    description: null,
    quality: null,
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
    { ...common, id: 15, name: "发型", kind: "appearance", category: "发型" },
  ];
  catalog.shops = [{ id: "glennsGoods", name: "格连商店", paymentNote: "支付说明" }];
  const offer = {
    shopId: "glennsGoods",
    deliveredItemId: 12,
    currencyItemId: 11,
  } as const;
  catalog.purchaseOffers = [
    { ...offer, id: "glennsGoods:1", price: { kind: "fixed", amount: 260 } },
    { ...offer, id: "glennsGoods:2", price: { kind: "fixed", amount: 300 } },
    { ...offer, id: "glennsGoods:3", price: { kind: "fixed", amount: 300 } },
    { ...offer, id: "glennsGoods:4", price: { kind: "fixed", amount: 220 }, note: "任务/限时货架" },
    {
      ...offer,
      id: "glennsGoods:5",
      deliveredItemId: 13,
      price: {
        kind: "dailyPurchaseCount",
        entries: [
          { purchasedToday: 0, amount: 100 },
          { purchasedToday: 1, amount: 50 },
          { purchasedToday: 2, amount: 50 },
        ],
      },
    },
    { ...offer, id: "glennsGoods:6", deliveredItemId: 14, price: { kind: "fixed", amount: 0 } },
    { ...offer, id: "glennsGoods:7", currencyItemId: 14, price: { kind: "fixed", amount: 0 } },
  ];

  const uses = utilityPaymentUses(catalog, 11, () => null);
  expect(uses).toMatchObject({
    shops: catalog.shops,
    rows: [
      {
        id: 12,
        amount: 260,
        fromMinimum: false,
        destination: { to: "/catalog/$id", params: { id: "12" } },
        supplemental: [
          { label: "其他报价", amount: 300 },
          { label: "任务/限时货架", amount: 220 },
        ],
      },
      {
        id: 13,
        amount: 50,
        fromMinimum: true,
        destination: {
          to: "/catalog/$id",
          params: { id: "15" },
          hash: "appearance-unlock-cards",
        },
        supplemental: [
          { label: "当日第 1 次", amount: 100 },
          { label: "当日第 2–3 次", amount: 50 },
        ],
      },
    ],
  });
  expect(utilityPaymentUses(catalog, 12, () => null)).toBeNull();
});
