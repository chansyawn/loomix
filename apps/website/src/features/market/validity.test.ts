import type {
  CropBoard,
  ItemOffers,
  MarketOffer,
  RefreshedItem,
  ShopBoard,
  ShopOverview,
} from "@loomix/schema/market";
import { expect, test } from "vite-plus/test";
import {
  activeOffers,
  boardTiming,
  canAutoCheck,
  delayedOverview,
  mergeOverview,
  codeDeadline,
  currentMarketItem,
  retryTime,
  updateOverview,
  validItemResult,
} from "./validity";

const now = Date.UTC(2026, 11, 30);
const end = new Date(now + 120_000).toISOString();
const page: ItemOffers = {
  server: "europe",
  category: "clothing",
  itemId: 60618,
  version: "eu-1",
  offers: [],
  updatedAt: new Date(now).toISOString(),
  endsAt: end,
};
const shop: ShopBoard = {
  status: "fresh",
  version: page.version,
  updatedAt: page.updatedAt,
  endsAt: end,
  canRefresh: true,
  items: [],
  checkedAt: {},
};

test("换轮只保留本轮作物的明细入口，未分享的商店商品仍可补采", () => {
  const crops: CropBoard = {
    ...shop,
    filterItemIds: [1],
    items: [
      {
        itemId: 2,
        maxPrice: 18,
        maxPriceWithCode: 15,
        publisherCount: 2,
        withCodeCount: 1,
      },
    ],
  };
  expect(currentMarketItem(shop, 3)).toEqual({ board: shop, quote: undefined });
  expect(currentMarketItem(crops, 1)).toEqual({ board: crops, quote: undefined });
  expect(currentMarketItem(crops, 2)?.quote).toMatchObject({ maxPrice: 18 });
  expect(currentMarketItem(crops, 3)).toBeUndefined();
  expect(currentMarketItem({ status: "unavailable" }, 1)).toBeUndefined();
  expect(currentMarketItem(undefined, 1)).toBeUndefined();
  expect(currentMarketItem({ ...crops, canRefresh: false }, 2)?.quote).toEqual(crops.items[0]);
});

test("自动补采按本轮未筛选的报价判断，暂停、过期或只有星空码筛选为空时不触发", () => {
  const id = 1;
  const crop = {
    ...shop,
    filterItemIds: [id],
    items: [],
  };
  expect(canAutoCheck(currentMarketItem(crop, 2), 2, now)).toBe(false);
  expect(canAutoCheck(currentMarketItem({ status: "unavailable" }, id), id, now)).toBe(false);
  for (const board of [crop, shop]) {
    expect(canAutoCheck(currentMarketItem(board, id), id, now)).toBe(true);
    expect(canAutoCheck(currentMarketItem({ ...board, canRefresh: false }, id), id, now)).toBe(
      false,
    );
    expect(canAutoCheck(currentMarketItem(board, id), id, Date.parse(end))).toBe(false);
  }
  const uncoded = {
    itemId: id,
    publisherCount: 1,
    withCodeCount: 0,
    maxPrice: 18,
    maxPriceWithCode: null,
  };
  const current = currentMarketItem({ ...crop, items: [uncoded] }, id);
  expect(canAutoCheck(current, id, now)).toBe(false);
  expect(canAutoCheck(current, id, now, "offers")).toBe(false);
  const listed = { ...shop, endsAt: end, items: [uncoded] };
  const item = currentMarketItem(listed, id);
  expect(canAutoCheck(item, id, now)).toBe(false);
  expect(canAutoCheck(item, id, now, "offers")).toBe(true);
  expect(
    canAutoCheck(
      currentMarketItem({ ...listed, checkedAt: { [id]: page.updatedAt } }, id),
      id,
      now,
      "offers",
    ),
  ).toBe(false);
});

test("自动补采复用两分钟内的空结果，换版仍冷却，其他物品不受影响", () => {
  const board = {
    ...shop,
    version: "eu-2",
    endsAt: new Date(now + 300_000).toISOString(),
    checkedAt: { 1: page.updatedAt },
  };
  expect(canAutoCheck(currentMarketItem(board, 1), 1, now + 119_999)).toBe(false);
  expect(canAutoCheck(currentMarketItem(board, 1), 1, now + 120_000)).toBe(true);
  expect(canAutoCheck(currentMarketItem(board, 2), 2, now)).toBe(true);
});

test("汇总读取失败时保留未到期品类并禁用补采，已到期或未支持的品类不能恢复旧数据", () => {
  const data: ShopOverview = {
    server: page.server,
    clothing: shop,
    furniture: { ...shop, endsAt: page.updatedAt },
  };
  expect(delayedOverview(data, now)).toEqual({
    ...data,
    clothing: { ...shop, status: "delayed", canRefresh: false },
    furniture: { status: "unavailable" },
  });
  const empty = { server: page.server, crops: { status: "unsupported" } } as const;
  expect(delayedOverview(empty, now)).toEqual(empty);
  expect(shop.canRefresh).toBe(true);
});

test("任一品类到期时重读汇总，等待新行情时逐步降低复查频率", () => {
  const fresh = { ...shop, endsAt: new Date(now + 900_000).toISOString() };
  const short = { ...fresh, endsAt: new Date(now + 10_000).toISOString() };
  expect(boardTiming([fresh], now)).toMatchObject({
    expires: now + 900_000,
    refreshAt: now + 60_000,
  });
  expect(boardTiming([fresh, short], now)).toMatchObject({
    expires: now + 10_000,
    refreshAt: now + 10_000,
  });
  expect(() => boardTiming([short], now + 10_000)).toThrow();
  const delayed = { ...fresh, status: "delayed" } as const;
  expect(boardTiming([delayed], now).refreshAt).toBe(now + 8000);
  expect(boardTiming([delayed], now, 1).refreshAt).toBe(now + 15_000);
  expect(boardTiming([{ status: "pending" }], now, 2).refreshAt).toBe(now + 30000);
  expect(boardTiming([fresh], now, 2).attempt).toBe(0);
  expect(boardTiming([{ status: "unsupported" }], now).refreshAt).toBe(now + 60_000);
});

test("采集时间只触发重读，跨过常规采集间隔后仍保留明细到官方换批", () => {
  const expires = now + 8 * 3_600_000;
  const until = new Date(expires).toISOString();
  const board = { ...shop, endsAt: until };
  expect(boardTiming([board], now + 299_000)).toMatchObject({ expires, refreshAt: now + 300_000 });
  expect(boardTiming([board], now + 300_000)).toMatchObject({ expires, refreshAt: now + 308_000 });
  expect(boardTiming([{ ...board, status: "delayed" }], expires - 1000)).toMatchObject({
    expires,
    refreshAt: expires,
  });
  expect(() => boardTiming([board], expires)).toThrow();
});

test("明细与补采按区服、品类、物品、版本和请求用途核对，截止时刻拒绝晚到结果", () => {
  const path = "/api/market/v1/europe/clothing/60618/offers?version=eu-1";
  const refresh = path.replace("/offers", "/refresh");
  const result: RefreshedItem = {
    server: page.server,
    category: page.category,
    itemId: page.itemId,
    version: page.version,
    updatedAt: page.updatedAt,
    checkedAt: null,
    item: null,
  };
  expect(validItemResult(path, page, end, now)).toBe(true);
  expect(validItemResult(refresh, result, end, now)).toBe(true);
  expect(validItemResult(refresh, page, end, now)).toBe(false);
  expect(validItemResult(path, result, end, now)).toBe(false);
  expect(validItemResult(path, { ...page, endsAt: "invalid" }, end, now)).toBe(false);
  for (const invalid of [
    { server: "america" },
    { category: "crops" },
    { itemId: 60617 },
    { version: "eu-2" },
    { updatedAt: end },
  ] as const) {
    expect(validItemResult(path, { ...page, ...invalid }, end, now)).toBe(false);
    expect(validItemResult(refresh, { ...result, ...invalid }, end, now)).toBe(false);
  }
  expect(validItemResult(path, page, end, Date.parse(end))).toBe(false);
  expect(validItemResult(refresh, result, end, Date.parse(end))).toBe(false);
});

test("码的独立期限只能缩短展示窗口，等待时间遵从数字和日期两种 Retry-After", () => {
  const offer: MarketOffer = {
    uid: "sample",
    nickname: "Example",
    lastSeenAt: page.updatedAt,
    price: 10,
    visitCode: "demo",
    visitCodeExpiresAt: null,
  };
  const early = new Date(now + 1000).toISOString();
  expect(codeDeadline(offer, end)).toBe(end);
  expect(codeDeadline({ ...offer, visitCodeExpiresAt: early }, end)).toBe(early);
  expect(codeDeadline({ ...offer, visitCodeExpiresAt: end }, early)).toBe(early);
  const sample = { ...page, offers: [{ ...offer, visitCodeExpiresAt: early }] };
  expect(activeOffers(sample, false, now)).toEqual({ offers: sample.offers, expires: now + 1000 });
  expect(activeOffers(sample, false, now + 1000)).toEqual({
    offers: [{ ...offer, visitCode: null }],
    expires: Date.parse(end),
  });
  expect(activeOffers(sample, true, now + 1000).offers).toEqual([]);
  expect(activeOffers(sample, false, Date.parse(end)).offers).toEqual([]);
  const wait = (value: string) =>
    retryTime(new Response(null, { headers: { "Retry-After": value } }), now);
  expect(wait("7")).toBe(now + 7000);
  expect(wait(new Date(now + 20000).toUTCString())).toBe(now + 20000);
  expect(wait("unknown")).toBe(now + 60_000);
});

test("补采只替换同服同版的指定物品，保留其他时间和品类，匿名汇总不含发布者", () => {
  const item = {
    itemId: page.itemId,
    withCodeCount: 1,
    publisherCount: 2,
  };
  const board: ShopBoard = {
    ...shop,
    items: [{ ...item, itemId: 20 }],
    checkedAt: { 20: page.updatedAt },
  };
  const data: ShopOverview = {
    server: page.server,
    clothing: board,
    furniture: board,
  };
  const checked = new Date(now + 1000).toISOString();
  const result: RefreshedItem = {
    server: page.server,
    category: page.category,
    itemId: page.itemId,
    version: page.version,
    item,
    updatedAt: checked,
    checkedAt: checked,
  };
  const next = updateOverview(data, result)!;
  expect(next).toMatchObject({
    clothing: {
      items: [board.items[0], item],
      checkedAt: { 20: page.updatedAt, [item.itemId]: checked },
    },
  });
  expect("furniture" in next && next.furniture).toBe(board);
  expect(board.items).toHaveLength(1);
  expect(JSON.stringify(next)).not.toMatch(/nickname|uid|visitCode|private|hidden/);
  for (const patch of [
    { server: "asia" },
    { category: "crops" },
    { version: "old" },
    { updatedAt: page.updatedAt },
    { itemId: 20 },
  ] as const)
    expect(updateOverview(next, { ...result, ...patch })).toBeUndefined();
  expect(updateOverview(next, { ...result, item: null })).toMatchObject({
    clothing: { items: board.items },
  });
  const regular = new Date(now + 20_000).toISOString();
  const newer = {
    ...data,
    clothing: { ...board, updatedAt: regular, checkedAt: {} },
  };
  expect(updateOverview(newer, result)).toBeUndefined();
  expect(updateOverview(newer, { ...result, updatedAt: regular })).toMatchObject({
    clothing: { checkedAt: { [item.itemId]: checked } },
  });
});

test("旧汇总不能回退同版单查、提前解除冷却或恢复已撤回的报价", () => {
  const newer = new Date(now + 1000).toISOString();
  const item = { itemId: 1, publisherCount: 2, withCodeCount: 1 };
  const current: ShopOverview = {
    server: page.server,
    clothing: {
      ...shop,
      checkedAt: { 1: newer, 2: newer, 3: page.updatedAt },
      items: [item, { ...item, itemId: 3 }],
    },
    furniture: shop,
  };
  const fresh = { ...item, itemId: 4 };
  const incoming: ShopOverview = {
    server: page.server,
    clothing: {
      ...shop,
      status: "delayed",
      canRefresh: false,
      checkedAt: { 1: page.updatedAt, 2: page.updatedAt, 3: newer, 4: newer },
      items: [{ ...item, publisherCount: 1 }, { ...item, itemId: 2 }, fresh],
    },
    furniture: { status: "unavailable" },
  };
  expect(mergeOverview(current, incoming)).toEqual({
    ...incoming,
    clothing: {
      ...incoming.clothing,
      checkedAt: { 1: newer, 2: newer, 3: newer, 4: newer },
      items: [item, fresh],
    },
  });
  expect(mergeOverview({ ...current, server: "asia" }, incoming)).toEqual(incoming);
});

test("菜市重读保留同版较新的单查，换版或失去授权时采用新汇总", () => {
  const item = {
    itemId: 1,
    publisherCount: 2,
    withCodeCount: 1,
    maxPrice: 18,
    maxPriceWithCode: 17,
  };
  const crops = { ...shop, filterItemIds: [1], items: [item] };
  const current = { server: page.server, crops: { ...crops, checkedAt: { 1: page.updatedAt } } };
  const incoming = { server: page.server, crops: { ...crops, items: [{ ...item, maxPrice: 17 }] } };
  expect(mergeOverview(current, incoming)).toEqual(current);
  for (const board of [{ ...crops, version: "v2" }, { status: "unsupported" }] as const) {
    const next = { server: page.server, crops: board };
    expect(mergeOverview(current, next)).toEqual(next);
  }
});
