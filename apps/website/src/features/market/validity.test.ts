import type {
  ItemOffers,
  MarketOffer,
  RefreshedOffers,
  ShopBoard,
  ShopOverview,
} from "@loomix/schema/market";
import { expect, test } from "vite-plus/test";
import {
  activeOffers,
  boardTiming,
  codeDeadline,
  retryTime,
  updateOverview,
  validOfferPage,
} from "./validity";

const now = Date.UTC(2026, 11, 30);
const end = new Date(now + 120_000).toISOString();
const page: ItemOffers = {
  server: "europe",
  category: "clothing",
  itemId: 60618,
  version: "eu-1",
  page: 2,
  hasMore: false,
  offers: [],
  matchedPublisherCount: 0,
  asOf: new Date(now).toISOString(),
  contactUntil: end,
};

test("任一品类到期时重读汇总，换批空档只提前复查一次，长期延迟不加快轮询", () => {
  const fresh = {
    status: "fresh",
    asOf: page.asOf,
    validUntil: new Date(now + 900_000).toISOString(),
    contactUntil: null,
  } as const;
  const short = { ...fresh, contactUntil: new Date(now + 10_000).toISOString() };
  expect(boardTiming([fresh], now, false)).toEqual({
    expires: now + 900_000,
    refreshAt: now + 60_000,
  });
  expect(boardTiming([fresh, short], now, false)).toEqual({
    expires: now + 10_000,
    refreshAt: now + 10_000,
  });
  expect(() => boardTiming([short], now + 10_000, false)).toThrow();
  const delayed = { ...fresh, status: "delayed" } as const;
  expect(boardTiming([delayed], now, true).refreshAt).toBe(now + 8000);
  expect(boardTiming([delayed], now, false).refreshAt).toBe(now + 60_000);
  expect(
    boardTiming([{ ...delayed, status: "unsupported", asOf: null, validUntil: null }], now, true)
      .refreshAt,
  ).toBe(now + 60_000);
});

test("采集时间只触发重读，跨过常规采集间隔后仍保留明细到官方换批", () => {
  const expires = now + 8 * 3_600_000;
  const until = new Date(expires).toISOString();
  const board = {
    status: "fresh",
    asOf: page.asOf,
    validUntil: until,
    contactUntil: until,
  } as const;
  expect(boardTiming([board], now + 299_000, false)).toEqual({ expires, refreshAt: now + 300_000 });
  expect(boardTiming([board], now + 300_000, false)).toEqual({ expires, refreshAt: now + 360_000 });
  expect(boardTiming([{ ...board, status: "delayed" }], expires - 1000, false)).toEqual({
    expires,
    refreshAt: expires,
  });
  expect(() => boardTiming([board], expires, false)).toThrow();
});

test("作废不同服、物品、版本或页码的晚到响应，联系方式到期当刻停止使用", () => {
  const path = "/api/market/v1/europe/clothing/60618/offers?version=eu-1&page=2";
  expect(validOfferPage(path, page, end, now)).toBe(true);
  for (const invalid of [
    { server: "america" },
    { category: "crops" },
    { itemId: 60617 },
    { version: "eu-2" },
    { page: 3 },
    { contactUntil: "invalid" },
  ] as const) {
    expect(validOfferPage(path, { ...page, ...invalid }, end, now)).toBe(false);
  }
  expect(validOfferPage(path, page, end, Date.parse(end))).toBe(false);
  const fullPath = path.replace("page=2", "all=true");
  const full = { ...page, page: 1 };
  expect(validOfferPage(fullPath, full, end, now)).toBe(true);
  expect(validOfferPage(fullPath, { ...full, hasMore: true }, end, now)).toBe(false);
  expect(validOfferPage(fullPath, { ...full, matchedPublisherCount: 1 }, end, now)).toBe(false);
  const table = {
    server: page.server,
    page: 1,
    version: page.version,
    asOf: page.asOf,
    contactUntil: end,
    offers: [],
    matchedOfferCount: 0,
    hasMore: false,
  };
  expect(validOfferPage("/api/market/v1/europe/crops/offers?version=eu-1", table, end, now)).toBe(
    true,
  );
});
test("码的独立期限只能缩短展示窗口，等待时间遵从数字和日期两种 Retry-After", () => {
  const offer: MarketOffer = {
    uid: "sample",
    nickname: "Example",
    lastSeenAt: page.asOf,
    price: 10,
    goodsId: null,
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
    minPrice: 10,
    maxPrice: 11,
    withCodeCount: 1,
    publisherCount: 2,
    sources: [{ goodsId: 123, categoryL2Id: null }],
  };
  const board: ShopBoard = {
    status: "fresh",
    coverage: "sample",
    validUntil: end,
    contactUntil: end,
    asOf: page.asOf,
    version: page.version,
    batchId: "a",
    refreshEndAt: end,
    sample: null,
    items: [{ ...item, itemId: 20 }],
    checkedAt: { 20: page.asOf },
  };
  const data: ShopOverview = {
    server: page.server,
    clothing: board,
    furniture: board,
    categories: null,
  };
  const checked = new Date(now + 1000).toISOString();
  const result: RefreshedOffers = {
    ...page,
    item,
    asOf: checked,
    page: 1,
    offers: [
      {
        nickname: "private",
        uid: "demo",
        lastSeenAt: checked,
        visitCode: "hidden",
        price: 10,
        goodsId: 123,
        visitCodeExpiresAt: null,
      },
    ],
  };
  const next = updateOverview(data, result)!;
  expect(next).toMatchObject({
    clothing: {
      items: [board.items[0], item],
      checkedAt: { 20: page.asOf, [item.itemId]: checked },
    },
  });
  expect("furniture" in next && next.furniture).toBe(board);
  expect(board.items).toHaveLength(1);
  expect(JSON.stringify(next)).not.toMatch(/nickname|uid|visitCode|private|hidden/);
  for (const patch of [
    { server: "asia" },
    { category: "crops" },
    { version: "old" },
    { contactUntil: "other" },
    { asOf: page.asOf },
    { itemId: 20 },
  ] as const)
    expect(updateOverview(next, { ...result, ...patch })).toBeUndefined();
  expect(updateOverview(next, { ...result, item: null })).toMatchObject({
    clothing: { items: board.items },
  });
  const regular = new Date(now + 20_000).toISOString();
  const newer = {
    ...data,
    clothing: { ...board, asOf: regular, checkedAt: { [item.itemId]: checked } },
  };
  expect(updateOverview(newer, result)).toBeUndefined();
  expect(updateOverview(newer, { ...result, asOf: regular })).toMatchObject({
    clothing: { checkedAt: { [item.itemId]: checked } },
  });
});
