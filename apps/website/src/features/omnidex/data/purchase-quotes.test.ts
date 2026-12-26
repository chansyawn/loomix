import { createImageResolver } from "@loomix/schema/assets";
import type { PurchaseOffer } from "@loomix/schema/catalog";
import { expect, test } from "vite-plus/test";
import { purchaseSourceLabels } from "@/features/shops/quotes";
import { addFixtureRecords, catalogFixture, imageIndexFixture } from "./fixture";
import { indexPurchaseQuotes, purchasePriceSummary } from "./purchase-quotes";

test("同店同物同币种的同价只展示一次，异价、跨店和同名异币种分别保留", () => {
  const { catalog, gameplayTags } = catalogFixture();
  addFixtureRecords(
    catalog,
    gameplayTags,
    { kind: "furniture", id: 1, name: "简约饮水器" },
    {
      kind: "material",
      id: 200002,
      name: "碎钱",
      image: { assetId: "coin.webp", variant: "icon" },
    },
    {
      kind: "material",
      id: 200012,
      name: "碎钱",
      image: { assetId: "other-coin.webp", variant: "icon" },
    },
  );
  catalog.shops.push(
    {
      id: "glennsGoods",
      name: "格连",
      tabs: [
        { id: 5, name: "备忘所需" },
        { id: 6, name: "缤纷园艺" },
      ],
    },
    {
      id: "neighborWardrobe",
      name: "友邻衣橱",
    },
  );
  const offer: PurchaseOffer = {
    id: "glennsGoods:1",
    shopId: "glennsGoods",
    deliveredItemId: 1,
    currencyItemId: 200002,
    price: { kind: "fixed", amount: 290 },
    sources: [{ kind: "cropSeed", shopLevel: 1, onDisplay: false, tabIds: [6] }],
  };
  catalog.purchaseOffers.push(
    offer,
    {
      ...offer,
      id: "glennsGoods:2",
      sources: [
        { kind: "fixedShelf", shopLevel: 1, onDisplay: false, tabIds: [6, 5] },
        { kind: "dailyRefresh", shopLevel: 2, onDisplay: true, tabIds: [] },
      ],
    },
    { ...offer, id: "glennsGoods:3", price: { kind: "fixed", amount: 360 }, note: "任务/限时货架" },
    { ...offer, id: "glennsGoods:4", currencyItemId: 200012 },
    { ...offer, id: "neighborWardrobe:1", shopId: "neighborWardrobe" },
  );
  const quotes = indexPurchaseQuotes(catalog, createImageResolver(imageIndexFixture(catalog))).get(
    1,
  );
  expect(quotes).toMatchObject([
    {
      id: "glennsGoods",
      prices: [
        {
          price: { kind: "fixed", amount: 290 },
          priceLabel: "290 碎钱",
          currency: { image: "coin.webp" },
          note: null,
        },
        { priceLabel: "290 碎钱", currency: { image: "other-coin.webp" }, note: null },
        {
          priceLabel: "360 碎钱",
          currency: { image: "coin.webp" },
          note: "任务/限时货架",
        },
      ],
    },
    {
      id: "neighborWardrobe",
      prices: [{ priceLabel: "290 碎钱", currency: { image: "coin.webp" }, note: null }],
    },
  ]);
  const glenns = quotes![0]!;
  expect(glenns.prices.map(({ sources }) => purchaseSourceLabels(glenns, sources))).toEqual([
    [
      "每日刷新 · 2 级 · 店内陈列",
      "固定货架 · 1 级 · 备忘所需、缤纷园艺",
      "种子货架 · 1 级 · 缤纷园艺",
    ],
    ["种子货架 · 1 级 · 缤纷园艺"],
    ["种子货架 · 1 级 · 缤纷园艺"],
  ]);
  expect(purchasePriceSummary(quotes)).toBe(
    "格连 290 碎钱 / 格连 290 碎钱 / 格连 360 碎钱 / 友邻衣橱 290 碎钱",
  );
});

test.each([false, true])("同价只显示一次短注，有未注来源时省略（反向读取 %s）", (reverse) => {
  const { catalog, gameplayTags } = catalogFixture();
  addFixtureRecords(
    catalog,
    gameplayTags,
    { kind: "furniture", id: 1, name: "粉白陶瓷杯" },
    { kind: "furniture", id: 2, name: "花叶拼布沙发椅" },
    { kind: "material", id: 200002, name: "碎钱" },
  );
  catalog.shops.push({ id: "glennsGoods", name: "格连" });
  const cup: PurchaseOffer = {
    id: "glennsGoods:1",
    shopId: "glennsGoods",
    deliveredItemId: 1,
    currencyItemId: 200002,
    price: { kind: "fixed", amount: 150 },
    note: "任务/限时货架",
  };
  const chair: PurchaseOffer = {
    ...cup,
    id: "glennsGoods:4",
    deliveredItemId: 2,
    price: { kind: "fixed", amount: 460 },
    note: undefined,
  };
  catalog.purchaseOffers.push(
    cup,
    { ...cup, id: "glennsGoods:2" },
    { ...cup, id: "glennsGoods:3" },
    chair,
    {
      ...chair,
      id: "glennsGoods:5",
      note: cup.note,
    },
  );
  if (reverse) catalog.purchaseOffers.reverse();
  const quotes = indexPurchaseQuotes(catalog, createImageResolver(imageIndexFixture(catalog)));
  expect(quotes.get(1)).toMatchObject([
    { prices: [{ priceLabel: "150 碎钱", note: "任务/限时货架", currency: { image: null } }] },
  ]);
  expect(quotes.get(2)).toMatchObject([{ prices: [{ priceLabel: "460 碎钱", note: null }] }]);
  expect(purchasePriceSummary(quotes.get(1))).toBe("150 碎钱");
});

test("次数价仅合并连续的同价次数，保留零价和档位缺口", () => {
  const { catalog, gameplayTags } = catalogFixture();
  addFixtureRecords(
    catalog,
    gameplayTags,
    { kind: "material", id: 1, name: "星锚" },
    { kind: "material", id: 2, name: "礼帽魔术券" },
    { kind: "material", id: 200003, name: "足迹" },
    { kind: "material", id: 200006, name: "街乐果冻" },
  );
  catalog.shops.push(
    { id: "loomixMart", name: "络米电视购" },
    { id: "galacticBazaar", name: "星空街市" },
  );
  const anchor: PurchaseOffer = {
    id: "loomixMart:2",
    shopId: "loomixMart",
    deliveredItemId: 1,
    currencyItemId: 200003,
    price: {
      kind: "dailyPurchaseCount",
      entries: [
        { purchasedToday: 0, amount: 100 },
        { purchasedToday: 1, amount: 200 },
        { purchasedToday: 2, amount: 200 },
      ],
    },
  };
  const ticket: PurchaseOffer = {
    id: "galacticBazaar:2",
    shopId: "galacticBazaar",
    deliveredItemId: 2,
    currencyItemId: 200006,
    price: { kind: "dailyPurchaseCount", entries: [{ purchasedToday: 0, amount: 0 }] },
  };
  catalog.purchaseOffers.push(
    anchor,
    { ...anchor, id: "loomixMart:3" },
    {
      ...anchor,
      id: "loomixMart:4",
      price: {
        kind: "dailyPurchaseCount",
        entries: [
          { purchasedToday: 0, amount: 100 },
          { purchasedToday: 2, amount: 100 },
        ],
      },
    },
    ticket,
    { ...ticket, id: "galacticBazaar:3", price: { kind: "fixed", amount: 0 } },
  );
  const quotes = indexPurchaseQuotes(catalog, createImageResolver(imageIndexFixture(catalog)));
  expect(quotes.get(1)?.[0].prices.map((quote) => quote.priceLabel)).toEqual([
    "当日第 1 次 100 足迹，第 2–3 次 200 足迹",
    "当日第 1 次 100 足迹，第 3 次 100 足迹",
  ]);
  expect(quotes.get(2)?.[0].prices.map((quote) => quote.priceLabel)).toEqual([
    "当日第 1 次 0 街乐果冻",
    "0 街乐果冻",
  ]);
  expect(quotes.get(200006)).toBeUndefined();
});
