import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import { serverIds } from "@loomix/schema/game-servers";
import {
  marketInterval,
  type CropOverview,
  type CropQuotes,
  type ItemOffers,
} from "@loomix/schema/market";
import { demoCollection, demoResponse } from "./demo.ts";
import { marketCatalog } from "./catalog.ts";
import { marketQuery, type LookupQuery } from "./request.ts";
import { addLookup, serveMarket, type BoardStore, type Lookup } from "./serve.ts";

const now = Date.UTC(2026, 11, 30, 15, 0, 5);
const url = "https://market.internal/api/market/v1/";
const request = (path: string, method = "GET") => new Request(url + path, { method });
const lookup: LookupQuery = {
  kind: "lookup",
  server: "asia",
  category: "furniture",
  itemId: 1489,
  version: "v",
  onlyWithCode: false,
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(now);
});
afterEach(() => {
  vi.useRealTimers();
});

test("按五服读取匿名样本、整页报价和单品明细，版本过期后停止读取", async () => {
  for (const server of serverIds) {
    const root = server + "/crops";
    const overview = await demoResponse(request(root));
    const raw = await overview.text();
    expect(raw).not.toMatch(/nickname|uid|visitCode|DEMO-/);
    const { crops } = JSON.parse(raw) as CropOverview;
    expect(crops.items).toHaveLength(3);
    const page = await demoResponse(request(root + "/offers?version=" + crops.version));
    expect(page.headers.get("Cache-Control")).toBe("private, no-store");
    const quotes = (await page.json()) as CropQuotes;
    expect(quotes).toMatchObject({ server, page: 1, matchedOfferCount: 27, hasMore: true });
    expect(quotes.offers).toHaveLength(20);
    const next = (await (
      await demoResponse(request(root + "/offers?page=2&version=" + crops.version))
    ).json()) as CropQuotes;
    expect(next.offers).toHaveLength(7);
    expect(next.hasMore).toBe(false);
    const item = (await (
      await demoResponse(
        request(root + "/120027/offers?onlyWithCode=true&version=" + crops.version),
      )
    ).json()) as ItemOffers;
    expect(item.offers).toHaveLength(3);
    expect(item.offers.every((offer) => offer.visitCode && offer.uid && offer.nickname)).toBe(true);
    expect((await demoResponse(request(root + "/offers?version=outdated"))).status).toBe(409);
  }
});
test("独立预览对未采样商品提供空列表和补查，真实服务仍拒绝未映射的物品", async () => {
  const { board, store } = fixture();
  const prefix = "asia/furniture/12345/";
  const suffix = "?version=" + board.version;
  const empty = await demoResponse(request(prefix + "offers" + suffix));
  expect(await empty.json()).toMatchObject({ offers: [], matchedPublisherCount: 0 });
  expect((await demoResponse(request(prefix + "lookup" + suffix, "POST"))).status).toBe(202);
  expect(
    (await serveMarket({ ...lookup, itemId: 12345, version: board.version! }, store)).status,
  ).toBe(404);
  expect((await demoResponse(request("asia/furniture/60618/offers" + suffix))).status).toBe(404);
});

test("请求只接受业务参数，不接受重复键、上游 ID、错误方法与未知区服", () => {
  for (const path of [
    "asia/crops?refresh=1",
    "world/crops",
    "cn/shop/",
    "cn/shop?url=elsewhere",
    "asia/crops/offers",
    "cn/crops/offers?version=a&version=b",
    "asia/crops/offers?version=v&onlyWithCode=1",
    "asia/crops/-3/offers?version=a",
    "cn/crops/offers?version=v&page=0",
    "cn/crops/offers?version=v&priceOrder=cost",
    "cn/furniture/4/offers?version=v&goodsId=1",
    "cn/clothing/3/lookup?version=v",
  ]) {
    expect(marketQuery(request(path)), path).toBeInstanceOf(Response);
  }
  expect(marketQuery(request("cn/crops/4/lookup?version=v", "POST"))).toBeInstanceOf(Response);
  expect(
    marketQuery(
      new Request(url + "cn/furniture/4/lookup?version=v", { method: "POST", body: "x" }),
    ),
  ).toBeInstanceOf(Response);
  expect(marketQuery(request("cn/furniture/4/lookup?version=v", "POST"))).toMatchObject({
    kind: "lookup",
    server: "cn",
    itemId: 4,
  });
});
test("补查按区服、品类、物品和批次合并，先合并再检查容量与冷却", async () => {
  const queue: Lookup[] = [];
  for (let itemId = 1; itemId <= 20; itemId++)
    expect(addLookup(queue, { ...lookup, itemId }, "batch", now + 1).status).toBe(202);
  expect(
    await addLookup(queue, { ...lookup, itemId: 1, onlyWithCode: true }, "batch", now + 2).json(),
  ).toMatchObject({ state: "merged", expiresAt: new Date(now + 1).toISOString() });
  const full = addLookup(queue, lookup, "batch", now + 1);
  expect(full.status).toBe(429);
  expect(full.headers.get("Retry-After")).toBe("60");
  queue[0].done = now;
  expect(addLookup(queue, { ...lookup, itemId: 1 }, "batch", now + 1).status).toBe(429);
  expect(addLookup(queue, { ...lookup, itemId: 1 }, "different", now + 2).status).toBe(202);
});
function fixture() {
  const pages = demoCollection("asia", "furniture", now);
  const { board } = pages.snapshot;
  const store: BoardStore = {
    supported: true,
    contacts: true,
    lookup: true,
    catalog: marketCatalog({
      crops: [1],
      goods: [
        [1, 1489, "furniture"],
        [2, 7, "furniture"],
      ],
    }),
    snapshot: () => pages.snapshot,
    categories: () => null,
    candidates: async () => pages.candidates,
    enqueue: () => new Response(null, { status: 202 }),
  };
  return { board, store };
}
test("权限与快照状态决定明细和补查，解密过程中到期或切版也拒绝访问", async () => {
  const { board, store } = fixture();
  const q = { ...lookup, version: board.version! };
  const get = { ...q, kind: "offers", page: 1 } as const;
  expect((await serveMarket(q, store)).status).toBe(202);
  expect((await serveMarket({ ...q, onlyWithCode: true }, store)).status).toBe(403);
  expect((await serveMarket(q, { ...store, lookup: false })).status).toBe(403);
  expect((await serveMarket(get, { ...store, contacts: false })).status).toBe(403);
  expect((await serveMarket({ ...get, itemId: 999 }, store)).status).toBe(404);
  expect(await (await serveMarket({ ...get, itemId: 7 }, store)).json()).toMatchObject({
    offers: [],
  });
  expect(
    (
      await serveMarket(get, {
        ...store,
        candidates: async () => {
          board.version = "changed";
          return [];
        },
      })
    ).status,
  ).toBe(409);
  board.version = get.version;
  expect(
    (
      await serveMarket(get, {
        ...store,
        candidates: async () => {
          vi.setSystemTime(now + marketInterval);
          return [];
        },
      })
    ).status,
  ).toBe(409);
});
test("缓存不跨有效期，停发联系信息时同时清除带码统计", async () => {
  const { store, board } = fixture();
  const shop = { kind: "shop", server: "asia" } as const;
  const ttl = async () => (await serveMarket(shop, store)).headers.get("Cache-Control");
  expect(await ttl()).toContain("max-age=60");
  vi.setSystemTime(Date.parse(board.contactUntil!) - 9500);
  expect(await ttl()).toContain("max-age=9");
  vi.setSystemTime(now + marketInterval);
  expect(await ttl()).toBe("private, no-store");
  const delayed = await (await serveMarket(shop, store)).json();
  expect(delayed).toMatchObject({
    furniture: { status: "unavailable", lookupEnabled: false, contactUntil: null },
  });
  expect(await (await serveMarket(shop, { ...store, supported: false })).json()).toMatchObject({
    furniture: { status: "unsupported" },
  });
});
