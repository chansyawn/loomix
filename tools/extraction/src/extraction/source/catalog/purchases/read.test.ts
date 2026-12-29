import { expect, test } from "vite-plus/test";
import { verifyPurchaseOffers } from "../../../../verify/purchases.ts";
import type { TableRow } from "../../../types.ts";
import { Tables } from "../../decode/tables.ts";
import { profile } from "../../../../profile.ts";
import { fieldSource } from "./channels.ts";
import type { GlennsShopUi } from "./glenns-ui.ts";
import { readPurchaseOffers } from "./read.ts";

const purchaseTablesByKind = profile.purchases;
const { items, ui } = profile.roots;
const tabSource = {
  kind: "assetJson",
  file: "prepared/glenns-shop-ui.json",
  source: "game-config.blk",
  pathId: "207",
  pointer: "/1/packetTabInfos",
  sha256: "a".repeat(64),
} as const;
const glennsShopUi: GlennsShopUi = {
  tabs: [
    { id: 3, name: "服饰家居" },
    { id: 5, name: "备忘所需" },
  ],
  tabIdsByGroup: new Map([
    [101, [3]],
    [701, [5]],
  ]),
  source: tabSource,
  tabEvidence: [tabSource],
};

type Cells = Record<number, number | string>;
interface FixtureRow extends TableRow {
  cells: Cells;
}

function purchaseTables() {
  const text: Record<number, string> = {
    34261523: "格连商店",
    180227290: "络米电视购",
    157822501: "友邻衣橱",
    1783769208: "星空街市",
    1415967509: "万礼馆",
    2798898123: "用碎钱购买",
    974612840: "魔术券可用街乐果冻",
    10: "碎钱",
    11: "碎钱",
    12: "足迹",
    13: "友邻服饰币",
    14: "万象礼券",
    15: "街乐果冻",
    21: "络米购物",
    22: "测试活动",
    23: "每日上新",
    24: "test测试活动",
    25: "用碎钱购买",
  };
  const rows: FixtureRow[] = [];
  function add(root: number, cells: Cells) {
    const row = { root, rowOffset: rows.length + 1, cells };
    rows.push(row);
    return row;
  }
  for (const [id, key, type] of [
    [10010, 10, 34],
    [200002, 11, 99],
    [200003, 12, 99],
    [200014, 13, 99],
    [200005, 14, 99],
    [200006, 15, 99],
  ] as const)
    add(items, { 0: id, 1: key, 2: type });
  const { stores, pages, tvStores, tvPages, tvTabs, npcLabels, npcShops, goods, tiers, gifts } =
    purchaseTablesByKind;
  add(stores, { 0: 1, 1: "STORE_TYPE_NPC" });
  add(stores, { 0: 8, 1: "STORE_TYPE_NPC_FRIEND" });
  add(pages, { 0: 1, 1: 1, 2: 1, 4: "STORE_PAGE_DAILY_REFRESH", 6: 101 });
  add(pages, { 0: 2, 1: 1, 2: 2, 4: "STORE_PAGE_DAILY_REFRESH", 6: 101 });
  add(pages, { 0: 502, 1: 8, 6: 504 });
  add(tvStores, { 0: 1, 2: 21, 3: 200003 });
  add(tvStores, { 0: 2, 2: 22, 3: 200003 });
  add(tvPages, { 0: 1, 4: 23, 6: 101 });
  add(tvPages, { 0: 2, 4: 24, 6: 88 });
  add(tvPages, { 0: 3, 4: 23, 6: 89 });
  add(tvPages, { 0: 4, 4: 23 });
  add(tvTabs, { 0: 1, 1: 1, 6: "1,2,4,18,20" });
  add(tvTabs, { 0: 2, 1: 2, 6: "3" });
  add(tvTabs, { 0: 3, 1: 1, 6: "" });
  add(npcLabels, { 0: 1, 6: 81 });
  add(npcShops, { 0: 1, 1: 81 });
  add(npcLabels, { 0: 2, 6: 82 });
  add(npcShops, { 0: 2, 1: 82 });
  add(goods, {
    0: 1,
    1: 101,
    2: 501,
    10: 2,
    7: 0,
    9: 5,
    17: "SHOP_SALE_CONDITION_LIMIT",
    18: "1",
    24: "orphan",
  });
  add(goods, { 0: 2, 1: 101, 2: 502, 10: 300 });
  add(tiers, { 0: 2, 1: "SHOP_GOODS_PRICE_TYPE_DAILY_COUNT", 2: "0:100,1:200,2:200" });
  add(goods, { 0: 3, 1: 101, 2: 501, 10: 2 });
  add(goods, { 0: 4, 1: 101, 2: 503, 11: 200014 });
  add(goods, { 0: 5, 1: 88, 2: 995, 10: 25, 11: 200003 });
  add(goods, { 0: 6, 1: 89, 2: 996, 10: 25, 11: 200003 });
  add(goods, { 0: 7, 1: 82, 2: 997 });
  add(goods, { 0: 8101, 1: 81, 2: 200007, 10: 2 });
  add(tiers, { 0: 8101, 1: "SHOP_GOODS_PRICE_TYPE_DAILY_COUNT", 2: "0:0,1:2" });
  for (const [id, item, price] of [
    [50301, 1161381, 1000],
    [50302, 1161380, 1500],
    [50303, 1161382, 1000],
  ] as const)
    add(goods, { 0: id, 1: 503, 2: item, 10: price, 11: 200014 });
  add(gifts, { 0: 1, 1: 2256, 4: 25, 5: 200005 });
  add(gifts, { 0: 2, 1: 2255, 4: 35, 5: 200005 });
  add(gifts, { 0: 9, 1: 2190, 4: 0, 5: 200005 });
  add(gifts, { 0: 9, 1: 2191, 5: 200005 });
  add(gifts, { 0: 9, 1: 2192, 4: 0 });
  add(gifts, { 0: 9, 1: 2193 });
  add(gifts, { 0: 9, 1: 2194, 4: 50, 5: 10010 });
  add(ui, { 0: 501, 13: 25, 14: 5 });
  const tables = Object.assign(Object.create(Tables.prototype) as Tables, {
    rows: (root: number) => rows.filter((row) => row.root === root),
    uint: (row: FixtureRow | undefined, field: number, fallback: number | null = null) => {
      const value = row?.cells[field];
      return typeof value === "number" ? value : fallback;
    },
    string: (row: FixtureRow | undefined, field: number) => {
      const value = row?.cells[field];
      return typeof value === "string" ? value : null;
    },
    textmap: Object.fromEntries(
      Object.entries(text).map(([key, nameZh], index) => [
        key,
        { nameZh, rowOffset: 1000 + index, nameEn: null, index },
      ]),
    ),
  });
  function cells(root: number, id: number) {
    return rows.find((row) => row.root === root && row.cells[0] === id)!.cells;
  }
  return { tables, cells, add };
}

function extract(fixture = purchaseTables()) {
  const result = readPurchaseOffers(fixture.tables, glennsShopUi);
  const verify = () =>
    verifyPurchaseOffers(
      result.data,
      result.proofs,
      fixture.tables,
      result.diagnostics,
      glennsShopUi,
    );
  function offerProof(id: string, field: string) {
    return result.proofs.find((proof) => proof.entity.id === id && proof.fieldPath === field)!;
  }
  return { ...fixture, ...result, verify, offerProof };
}

test("魔术券有直接货币配置或交付物变化时要求复核文本推断", () => {
  const fixture = purchaseTables();
  const ticket = fixture.cells(purchaseTablesByKind.goods, 8101);
  ticket[11] = 200003;
  const direct = extract(fixture);
  expect(
    direct.data.purchaseOffers.find(({ id }) => id === "galacticBazaar:8101")?.currencyItemId,
  ).toBe(200003);
  expect(
    direct.data.purchaseOffers.find(({ id }) => id === "galacticBazaar:8101"),
  ).not.toHaveProperty("currencyFromText");
  expect(direct.verify).toThrow("移除文本推断");
  delete ticket[11];
  ticket[2] = 501;
  expect(extract(fixture).verify).toThrow("交付物变化");
});

test("仅标记用游戏说明确定货币的报价，商品明示货币时优先采用直接配置", () => {
  const fixture = purchaseTables();
  fixture.cells(purchaseTablesByKind.goods, 3)[11] = 200002;
  const { data, verify, offerProof } = extract(fixture);
  const offers = data.purchaseOffers.filter(({ deliveredItemId }) => deliveredItemId === 501);
  const fromText = offers.filter((offer) => offer.currencyFromText);
  expect(fromText).toHaveLength(1);
  const offer = fromText[0]!;
  expect(offer.id).toMatch(/:1$/);
  expect(offer.currencyItemId).toBe(200002);
  expect(offers.find(({ id }) => id === "loomixMart:1")).not.toHaveProperty("currencyFromText");
  expect(verify).not.toThrow();
  delete offer.currencyFromText;
  expect(verify).toThrow("Frozen purchase");
  offer.currencyFromText = true;
  offerProof(offer.id, "currencyFromText").sources.pop();
  expect(verify).toThrow("Independent field provenance sources");
});

test("同一商品按店分别报价，同店合并入口并保留同价商品各自的来源", () => {
  const { data, diagnostics, verify, offerProof } = extract();
  expect(verify).not.toThrow();
  const offers = data.purchaseOffers.filter((offer) => offer.deliveredItemId === 501);
  expect(offers.map(({ id, currencyItemId, price }) => [id, currencyItemId, price])).toEqual([
    ["glennsGoods:1", 200002, { kind: "fixed", amount: 2 }],
    ["glennsGoods:3", 200002, { kind: "fixed", amount: 2 }],
    ["loomixMart:1", 200003, { kind: "fixed", amount: 2 }],
    ["loomixMart:3", 200003, { kind: "fixed", amount: 2 }],
  ]);
  expect(
    offerProof("glennsGoods:1", "shopId").sources.filter(
      (source) => source.kind === "table" && source.table === purchaseTablesByKind.pages,
    ),
  ).toHaveLength(2);
  expect(diagnostics.rows[0]).toMatchObject({
    amount: 2,
    currency: null,
    conditions: [
      { field: 17, kind: "SHOP_SALE_CONDITION_LIMIT", parameters: "1" },
      { field: 23, kind: null, parameters: "orphan" },
    ],
  });
  expect(diagnostics.rows[0]!.numericCandidates).toEqual(
    expect.arrayContaining([
      { field: 7, nativeValue: 0 },
      { field: 8, nativeValue: null },
      { field: 9, nativeValue: 5 },
    ]),
  );
  expect(diagnostics.rows.find((entry) => entry.goodsId === 2)).toMatchObject({
    amount: 300,
    rawTier: "0:100,1:200,2:200",
  });
  expect(data.purchaseOffers.find((offer) => offer.id === "loomixMart:2")?.price).toEqual({
    kind: "dailyPurchaseCount",
    entries: [
      { purchasedToday: 0, amount: 100 },
      { purchasedToday: 1, amount: 200 },
      { purchasedToday: 2, amount: 200 },
    ],
  });
  expect(data.purchaseOffers.find((offer) => offer.id === "galacticBazaar:8101")).toMatchObject({
    currencyItemId: 200006,
    currencyFromText: true,
    price: {
      kind: "dailyPurchaseCount",
      entries: [
        { purchasedToday: 0, amount: 0 },
        { purchasedToday: 1, amount: 2 },
      ],
    },
  });
});

const startsAt = "2027-08-27 12:00:00";
const endsAt = "2027-09-03 12:00:00";
const shelfNote = "任务/限时货架";

test("同店按直接交付物、币种和完整价格规则比较；零价、异序和未注明的入口分别保留", () => {
  const fixture = purchaseTables();
  const { add, cells } = fixture;
  const { pages, goods, tiers } = purchaseTablesByKind;
  add(pages, {
    0: 70,
    1: 1,
    2: 1,
    4: "STORE_PAGE_DAILY_REFRESH",
    6: 3114,
    11: startsAt,
    12: endsAt,
  });
  add(goods, { 0: 21, 1: 3114, 2: 800, 10: 0 });
  add(goods, { 0: 22, 1: 101, 2: 800, 10: 0 });
  add(tiers, { 0: 21, 1: "SHOP_GOODS_PRICE_TYPE_DAILY_COUNT", 2: "0:0,1:2" });
  add(tiers, { 0: 22, 1: "SHOP_GOODS_PRICE_TYPE_DAILY_COUNT", 2: "0:0,1:2" });
  add(goods, { 0: 23, 1: 3114, 2: 801, 10: 100 });
  add(goods, { 0: 24, 1: 3114, 2: 800, 10: 100, 11: 200014 });
  const sameRule = extract(fixture);
  expect(sameRule.data.purchaseOffers.every((offer) => !offer.note)).toBe(true);
  expect(sameRule.verify).not.toThrow();
  cells(tiers, 22)[2] = "0:0,1:3";
  const mixed = extract(fixture);
  const noted = mixed.data.purchaseOffers.filter((offer) => offer.note);
  expect(noted.map(({ id, note }) => [id, note])).toEqual([["glennsGoods:21", shelfNote]]);
  expect(mixed.verify).not.toThrow();
  mixed.data.purchaseOffers.reverse();
  expect(mixed.verify).not.toThrow();
  const proof = mixed.offerProof("glennsGoods:21", "note");
  const original = proof.sources;
  proof.sources = proof.sources.filter(
    (source) => source.kind !== "table" || source.table !== tiers,
  );
  expect(mixed.verify).toThrow("Independent field provenance sources");
  proof.sources = original;
  noted[0]!.note = "常驻货架";
  expect(mixed.verify).toThrow("Frozen shelf note glennsGoods:21");
  add(pages, { 0: 71, 1: 1, 2: 1, 4: "STORE_PAGE_DAILY_REFRESH", 6: 3114 });
  const mixedPages = extract(fixture);
  expect(mixedPages.data.purchaseOffers.every((offer) => !offer.note)).toBe(true);
  expect(mixedPages.verify).not.toThrow();
});

test("格连报价保留有效入口及页签，并记录已结束的限时排除", () => {
  const fixture = purchaseTables();
  const { add } = fixture;
  const { pages, goods } = purchaseTablesByKind;
  const historical = {
    1: 1,
    4: "STORE_PAGE_DAILY_REFRESH",
    11: "2026-08-27 12:00:00",
    12: profile.purchases.glennsQuoteCutoff,
  };
  add(pages, { ...historical, 0: 70, 6: 700 });
  add(pages, { ...historical, 0: 71, 6: 701 });
  add(pages, { 0: 72, 1: 1, 2: 1, 4: "STORE_PAGE_FIXED", 6: 701 });
  add(pages, { 0: 73, 1: 1, 2: 3, 4: "STORE_PAGE_CROP_SEED", 6: 701 });
  add(pages, { 0: 74, 1: 1, 2: 2, 4: "STORE_PAGE_DAILY_REFRESH", 6: 702 });
  add(goods, { 0: 21, 1: 700, 2: 800, 10: 150 });
  add(goods, { 0: 22, 1: 701, 2: 800, 10: 60 });
  add(goods, { 0: 23, 1: 702, 2: 801, 10: 870 });
  const { data, diagnostics, offerProof, verify } = extract(fixture);
  expect(data.shops.find(({ id }) => id === "glennsGoods")?.tabs).toEqual(glennsShopUi.tabs);
  expect(data.purchaseOffers.filter(({ deliveredItemId }) => deliveredItemId === 800)).toEqual([
    {
      id: "glennsGoods:22",
      shopId: "glennsGoods",
      deliveredItemId: 800,
      currencyItemId: 200002,
      currencyFromText: true,
      price: { kind: "fixed", amount: 60 },
      sources: [
        { kind: "cropSeed", shopLevel: 3, onDisplay: false, tabIds: [5] },
        { kind: "fixedShelf", shopLevel: 1, onDisplay: false, tabIds: [5] },
      ],
    },
  ]);
  expect(diagnostics.rows.find(({ goodsId }) => goodsId === 21)?.outcomes).toEqual([
    { shopId: "glennsGoods", reason: "historical_shelf" },
  ]);
  expect(data.purchaseOffers.find(({ id }) => id === "glennsGoods:23")?.sources).toEqual([
    { kind: "dailyRefresh", shopLevel: 2, onDisplay: false, tabIds: [] },
  ]);
  expect(verify).not.toThrow();
  const proof = offerProof("glennsGoods:22", "sources");
  proof.sources = proof.sources.filter((source) => source.kind !== "assetJson");
  expect(verify).toThrow("Independent field provenance sources");
});

test("格连报价按店页等级去重，只有明确的陈列组才标为店内陈列", () => {
  const fixture = purchaseTables();
  const { add, cells } = fixture;
  const { pages, goods, displayGroups } = purchaseTablesByKind;
  add(goods, { 0: 21, 1: 702, 2: 800, 10: 120 });
  for (const [pageId, level] of [
    [70, 3],
    [71, 2],
    [72, 2],
  ] as const)
    add(pages, { 0: pageId, 1: 1, 2: level, 4: "STORE_PAGE_DAILY_REFRESH", 6: 702, 7: 2, 15: 9 });
  expect(() => extract(fixture)).toThrow("Missing display group");
  const display = add(displayGroups, { 0: 9, 1: "1,1" }).cells;
  expect(() => extract(fixture)).toThrow("Duplicate display slot");
  display[1] = "1,2,3";
  expect(() => extract(fixture)).toThrow("Display count mismatch");
  display[1] = "1,2";
  const { data, verify, offerProof } = extract(fixture);
  const sources = data.purchaseOffers.find(({ id }) => id === "glennsGoods:21")!.sources!;
  expect(sources).toEqual([
    { kind: "dailyRefresh", shopLevel: 2, onDisplay: true, tabIds: [] },
    { kind: "dailyRefresh", shopLevel: 3, onDisplay: true, tabIds: [] },
  ]);
  expect(verify).not.toThrow();
  sources[0]!.shopLevel = 1;
  expect(verify).toThrow("Frozen purchase glennsGoods:21");
  sources[0]!.shopLevel = 2;
  const proof = offerProof("glennsGoods:21", "sources");
  proof.sources = proof.sources.filter(
    (source) => source.kind !== "table" || source.table !== displayGroups,
  );
  expect(verify).toThrow("Independent field provenance sources");
  Object.assign(cells(pages, 1), { 7: 2, 15: 9 });
  expect(() => extract(fixture)).toThrow("also references a shop tab");
  delete cells(pages, 1)[2];
  expect(() => extract(fixture)).toThrow("Missing shop level");
});

test("万礼馆按复合 ID 保留礼品，缺价、缺币和同名假币保留原值与各自原因", () => {
  const { data, diagnostics, verify } = extract();
  expect(
    data.purchaseOffers
      .filter((entry) => entry.shopId === "giftarium")
      .map(({ id, price }) => [id, price]),
  ).toEqual([
    ["giftarium:1:2256", { kind: "fixed", amount: 25 }],
    ["giftarium:2:2255", { kind: "fixed", amount: 35 }],
    ["giftarium:9:2190", { kind: "fixed", amount: 0 }],
  ]);
  expect(
    diagnostics.giftRows
      .slice(3)
      .map(({ itemId, amount, currency, reasons }) => [itemId, amount, currency, reasons]),
  ).toEqual([
    [2191, null, 200005, ["amount_missing"]],
    [2192, 0, null, ["currency_unconfirmed"]],
    [2193, null, null, ["currency_unconfirmed", "amount_missing"]],
    [2194, 50, 10010, ["currency_unconfirmed"]],
  ]);
  diagnostics.giftRows[3]!.amount = 0;
  expect(verify).toThrow("Frozen gift diagnostic 9:2191");
});

test("空入口、测试店和测试页保留路径；无入口组 503 三件完整保留候选", () => {
  const { data, diagnostics, verify } = extract();
  expect(diagnostics.emptyGroups).toEqual([504]);
  expect(diagnostics.missingTvPages).toEqual([18, 20]);
  expect(diagnostics.tvPageLinks.map(({ pageId, reason }) => [pageId, reason])).toEqual([
    [1, "linked"],
    [2, "test_page"],
    [4, "empty_page"],
    [18, "missing_page"],
    [20, "missing_page"],
    [3, "test_page"],
    [null, "empty_tab"],
  ]);
  expect(
    diagnostics.rows
      .filter((entry) => entry.groupId === 503)
      .map(({ itemId, amount, currency, outcomes }) => [itemId, amount, currency, outcomes]),
  ).toEqual(
    [
      [1161381, 1000],
      [1161380, 1500],
      [1161382, 1000],
    ].map(([item, amount]) => [
      item,
      amount,
      200014,
      [{ shopId: null, reason: "unlinked_goods_group" }],
    ]),
  );
  expect(
    diagnostics.rows
      .filter((entry) => [88, 89].includes(entry.groupId))
      .map(({ outcomes }) => outcomes),
  ).toEqual([[{ shopId: null, reason: "test_page" }], [{ shopId: null, reason: "test_page" }]]);
  expect(diagnostics.rows.find((entry) => entry.groupId === 82)?.outcomes).toEqual([
    { shopId: "galacticBazaar", reason: "currency_unconfirmed" },
    { shopId: "galacticBazaar", reason: "amount_missing" },
  ]);
  expect(
    data.purchaseOffers.some((entry) =>
      [1161381, 1161380, 1161382, 995, 996].includes(entry.deliveredItemId),
    ),
  ).toBe(false);
  diagnostics.rows.find((entry) => entry.groupId === 503)!.outcomes = [];
  expect(verify).toThrow("Frozen goods diagnostic 50301");
});

test("独立验收拒绝报价与依据一起改指同名碎钱、同值无关文案和同价商品行", () => {
  const { data, tables, offerProof, verify } = extract();
  const offer = data.purchaseOffers.find((entry) => entry.id === "glennsGoods:1")!;
  const proof = offerProof(offer.id, "currencyItemId");
  const original = proof.sources;
  offer.currencyItemId = 10010;
  proof.sources = original.map((source) =>
    source.kind === "table" && source.table === items
      ? fieldSource(tables.byId(items).get(10010)!, [0, 1, 2])
      : source,
  );
  expect(verify).toThrow("Frozen purchase glennsGoods:1");
  offer.currencyItemId = 200002;
  expect(verify).toThrow("Independent field provenance sources");
  proof.sources = original.map((source) =>
    source.kind === "table" && source.rowOffset === tables.textmap[2798898123]!.rowOffset
      ? { ...source, rowOffset: tables.textmap[25]!.rowOffset }
      : source,
  );
  expect(verify).toThrow("Independent field provenance sources");
  proof.sources = original;
  offerProof(offer.id, "price").sources = offerProof("glennsGoods:3", "price").sources;
  expect(verify).toThrow("Independent field provenance sources");
});

test("独立验收从冻结表检查货币类型、名称和入口诊断", () => {
  const { cells, diagnostics, verify } = extract();
  const currency = cells(items, 200002);
  currency[2] = 34;
  expect(verify).toThrow("Frozen currency type 200002");
  currency[2] = 99;
  currency[1] = 12;
  expect(verify).toThrow("Frozen currency name 200002");
  currency[1] = 11;
  diagnostics.entrances[0]!.startsAt = "2026-01-01";
  expect(verify).toThrow("Frozen purchase entrances");
  diagnostics.entrances[0]!.startsAt = null;
  diagnostics.tvPageLinks.at(-1)!.reason = "missing_page";
  expect(verify).toThrow("Frozen TV page links");
});

test.each(["0:0,0:2", "1:2,0:0", "0:", "0:9007199254740992"])(
  "商品次数价 %s 解析失败时中止",
  (raw) => {
    const { tables, cells } = purchaseTables();
    cells(purchaseTablesByKind.tiers, 2)[2] = raw;
    expect(() => readPurchaseOffers(tables, glennsShopUi)).toThrow();
  },
);

test("相同万礼馆复合身份的冲突价格中止提取", () => {
  const { tables, add } = purchaseTables();
  add(purchaseTablesByKind.gifts, { 0: 1, 1: 2256, 4: 50, 5: 200005 });
  expect(() => readPurchaseOffers(tables, glennsShopUi)).toThrow("Duplicate gift row");
});
