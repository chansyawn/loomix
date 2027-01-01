import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import { serverIds } from "@loomix/schema/game-servers";
import {
  marketInterval,
  type CropOverview,
  type CropQuotes,
  type ItemOffers,
} from "@loomix/schema/market";
import { demoCollection, demoItem, demoResponse } from "./demo.ts";
import { marketCatalog } from "./catalog.ts";
import { marketQuery, type RefreshQuery } from "./request.ts";
import { serveMarket, type BoardStore } from "./serve.ts";

const now = Date.UTC(2026, 11, 30, 15, 0, 5);
const url = "https://market.internal/api/market/v1/";
const request = (path: string, method = "GET") => new Request(url + path, { method });
const refresh: RefreshQuery = {
  kind: "refresh",
  server: "asia",
  category: "furniture",
  itemId: 1489,
  version: "v",
  onlyWithCode: false,
  ifEmpty: false,
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(now);
});
afterEach(() => {
  vi.useRealTimers();
});

test("定时采集换版本，报价与联系方式共用本次调价时间", () => {
  const time = Date.parse("2026-12-31T21:07:00+08:00");
  const first = demoCollection("cn", "crops", time).snapshot.board;
  const next = demoCollection("cn", "crops", time + marketInterval).snapshot.board;
  expect(first.refreshEndAt).toBe("2027-01-01T04:00:00.000Z");
  expect(first.contactUntil).toBe(first.refreshEndAt);
  expect(next.contactUntil).toBe(first.refreshEndAt);
  expect(next.validUntil).toBe(first.refreshEndAt);
  expect(next.version).not.toBe(first.version);
  expect(next.batchId).toBe(first.batchId);
  expect(next.refreshEndAt).toBe(first.refreshEndAt);
});

test("演示菜市在服务器时间 12 点和 20 点换批，家具和服饰在 6 点换批", () => {
  for (const [server, category, boundary, hours] of [
    ["cn", "crops", "2026-12-31T12:00:00+08:00", 8],
    ["europe", "crops", "2026-12-31T20:00:00+01:00", 16],
    ["america", "furniture", "2026-12-31T06:00:00-05:00", 24],
    ["asia", "clothing", "2026-12-31T06:00:00+08:00", 24],
  ] as const) {
    const time = Date.parse(boundary);
    const before = demoCollection(server, category, time - 1).snapshot.board;
    const after = demoCollection(server, category, time).snapshot.board;
    expect(before.refreshEndAt).toBe(new Date(time).toISOString());
    expect(before.validUntil).toBe(before.refreshEndAt);
    expect(after.batchId).not.toBe(before.batchId);
    expect(after.refreshEndAt).toBe(new Date(time + hours * 3_600_000).toISOString());
  }
});

test("五服演示 UID 和星空码格式接近市集样本，换版和重复补采时保持稳定", () => {
  const catalog = marketCatalog({ crops: [120027], goods: [] });
  const ids = new Set<string>();
  for (const server of serverIds) {
    const query = { ...refresh, server, category: "crops", itemId: 120027 } as const;
    const contacts = () =>
      [
        ...demoCollection(server, "crops", Date.now()).candidates,
        ...demoItem(query, catalog).candidates,
      ].map(({ uid, visitCode }) => ({ uid, visitCode }));
    const first = contacts();
    expect(first.some(({ visitCode }) => visitCode === null)).toBe(true);
    expect(first.some(({ visitCode }) => visitCode !== null)).toBe(true);
    for (const { uid, visitCode } of first) {
      expect(uid).toMatch(/^[1-9]\d{8}$/);
      expect(ids.has(uid)).toBe(false);
      ids.add(uid);
      if (visitCode !== null) expect(visitCode).toMatch(/^[2346789ABCDEFGHIJKMNPQRTUVWXYZ]{8}$/);
    }
    vi.advanceTimersByTime(marketInterval);
    expect(contacts()).toEqual(first);
  }
});

test("按五服读取匿名样本、整页报价和单品明细，版本过期后停止读取", async () => {
  for (const server of serverIds) {
    const root = server + "/crops";
    const overview = await demoResponse(request(root));
    const raw = await overview.text();
    expect(raw).not.toMatch(/nickname|uid|visitCode|Demo /);
    const { crops } = JSON.parse(raw) as CropOverview;
    expect(crops.items).toHaveLength(3);
    const page = await demoResponse(request(root + "/offers?version=" + crops.version));
    expect(page.headers.get("Cache-Control")).toBe("private, no-store");
    const quotes = (await page.json()) as CropQuotes;
    expect(quotes).toMatchObject({ server, page: 1, matchedOfferCount: 27, hasMore: true });
    expect(quotes.offers).toHaveLength(20);
    expect(quotes.offers[0].lastSeenAt).toBe(crops.asOf);
    expect(quotes.offers[0]).not.toHaveProperty("publishId");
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
    for (const { uid, visitCode } of item.offers) {
      expect(raw).not.toContain(uid);
      if (visitCode) expect(raw).not.toContain(visitCode);
    }
    const all = await demoResponse(
      request(root + "/120027/offers?all=true&version=" + crops.version),
    );
    expect(all.headers.get("Cache-Control")).toBe("private, no-store");
    const full = (await all.json()) as ItemOffers;
    expect(full).toMatchObject({ page: 1, hasMore: false, matchedPublisherCount: 9 });
    expect(full.offers).toHaveLength(9);
    expect(full.offers.map((row) => row.price)).toEqual([18, 17, 16, 15, 14, 13, 12, 11, 9]);
    expect((await demoResponse(request(root + "/120027/offers?all=true&version=old"))).status).toBe(
      409,
    );
    expect((await demoResponse(request(root + "/offers?version=outdated"))).status).toBe(409);
  }
});
test("独立预览对未采样商品提供空列表和补采，真实服务仍拒绝未映射的物品", async () => {
  const { board, store } = fixture();
  const prefix = "asia/furniture/12345/";
  const suffix = "?version=" + board.version;
  const empty = await demoResponse(request(prefix + "offers" + suffix));
  expect(await empty.json()).toMatchObject({ offers: [], matchedPublisherCount: 0 });
  const fresh = await demoResponse(request(prefix + "offers" + suffix, "POST"));
  expect(fresh.status).toBe(200);
  expect(await fresh.json()).toMatchObject({
    itemId: 12345,
    page: 1,
    matchedPublisherCount: 0,
    item: null,
  });
  const path = "asia/furniture/1489/offers" + suffix;
  const checked = (await (await demoResponse(request(path, "POST"))).json()) as ItemOffers;
  const reopened = (await (await demoResponse(request(path))).json()) as ItemOffers;
  expect(checked.offers).toEqual(reopened.offers);
  expect(
    (await serveMarket({ ...refresh, itemId: 12345, version: board.version! }, store)).status,
  ).toBe(404);
  expect((await demoResponse(request("asia/furniture/60618/offers" + suffix))).status).toBe(404);
});

test("商店看板的完整列表按发布者去重，先列有星空码的分享", async () => {
  const { snapshot } = demoCollection("cn", "clothing", now);
  const path = "cn/clothing/60618/offers?all=true&version=" + snapshot.board.version;
  const full = (await (await demoResponse(request(path))).json()) as ItemOffers;
  const coded = (await (
    await demoResponse(request(path + "&onlyWithCode=true"))
  ).json()) as ItemOffers;
  expect(full).toMatchObject({ category: "clothing", matchedPublisherCount: 12, hasMore: false });
  expect(new Set(full.offers.map((offer) => offer.uid)).size).toBe(12);
  expect(coded).toMatchObject({ matchedPublisherCount: 8, hasMore: false });
  expect(coded.offers).toEqual(full.offers.slice(0, 8));
  expect(full.offers.slice(8).every((offer) => offer.visitCode === null)).toBe(true);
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
    "cn/crops/offers?version=v&all=true",
    "cn/crops/4/offers?version=v&all=true&page=1",
    "cn/clothing/4/offers?version=v&all=1",
    "cn/clothing/4/offers?version=v&all=true&all=true",
    "cn/furniture/4/offers?version=v&goodsId=1",
    "cn/clothing/3/refresh?version=v",
  ]) {
    expect(marketQuery(request(path)), path).toBeInstanceOf(Response);
  }
  for (const path of [
    "cn/furniture/4/lookup?version=v",
    "cn/crops/offers?version=v",
    "cn/furniture/4/offers?version=v&page=2",
    "cn/furniture/4/offers?version=v&ifEmpty=1",
    "cn/furniture/4/offers?version=v&all=true",
  ]) {
    expect(marketQuery(request(path, "POST"))).toBeInstanceOf(Response);
  }
  expect(
    marketQuery(
      new Request(url + "cn/furniture/4/offers?version=v", { method: "POST", body: "x" }),
    ),
  ).toBeInstanceOf(Response);
  expect(marketQuery(request("cn/crops/4/offers?version=v&ifEmpty=true", "POST"))).toMatchObject({
    kind: "refresh",
    server: "cn",
    category: "crops",
    itemId: 4,
    ifEmpty: true,
  });
});
function fixture() {
  const pages = demoCollection("asia", "furniture", now);
  const { board } = pages.snapshot;
  const store: BoardStore = {
    supported: true,
    available: () => true,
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
    refresh: vi.fn(async () => undefined),
  };
  return { board, store };
}
test("账号与快照状态决定明细和补采，解密过程中到期或切版也拒绝访问", async () => {
  const { board, store } = fixture();
  const q = { ...refresh, version: board.version! };
  const get = { ...q, kind: "offers", page: 1 } as const;
  expect((await serveMarket(q, store)).status).toBe(200);
  expect(store.refresh).toHaveBeenCalledOnce();
  expect((await serveMarket({ ...q, ifEmpty: true }, store)).status).toBe(200);
  expect(store.refresh).toHaveBeenCalledOnce();
  expect((await serveMarket({ ...q, itemId: 7, ifEmpty: true }, store)).status).toBe(200);
  expect(store.refresh).toHaveBeenCalledTimes(2);
  expect((await serveMarket(q, { ...store, available: () => false })).status).toBe(403);
  expect((await serveMarket(get, { ...store, available: () => false })).status).toBe(403);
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
          vi.setSystemTime(Date.parse(board.refreshEndAt!));
          return [];
        },
      })
    ).status,
  ).toBe(409);
});
test("缓存不跨下次采集和本批截止时间，更新延迟时仍能查看同批报价", async () => {
  const { store, board } = fixture();
  const shop = { kind: "shop", server: "asia" } as const;
  const ttl = async () => (await serveMarket(shop, store)).headers.get("Cache-Control");
  expect(await ttl()).toContain("max-age=60");
  vi.setSystemTime(Date.parse(board.asOf!) + marketInterval - 9500);
  expect(await ttl()).toContain("max-age=9");
  vi.setSystemTime(now + marketInterval);
  expect(await ttl()).toBe("private, no-store");
  expect(await (await serveMarket(shop, store)).json()).toMatchObject({
    furniture: {
      status: "delayed",
      contactUntil: board.refreshEndAt,
      items: board.items,
    },
  });
  vi.setSystemTime(now + 4 * marketInterval);
  const query = { ...refresh, version: board.version!, kind: "offers", page: 1 } as const;
  expect((await serveMarket(query, store)).status).toBe(200);
  const paused = { ...store, available: () => false };
  expect(await (await serveMarket(shop, paused)).json()).toMatchObject({
    furniture: {
      contactUntil: null,
      items: board.items.map(() => ({ withCodeCount: null })),
    },
  });
  expect((await serveMarket(query, paused)).status).toBe(403);
  vi.setSystemTime(Date.parse(board.validUntil!));
  expect(await (await serveMarket(shop, store)).json()).toMatchObject({
    furniture: { status: "unavailable", contactUntil: null, items: [] },
  });
  expect(await (await serveMarket(shop, { ...store, supported: false })).json()).toMatchObject({
    furniture: { status: "unsupported" },
  });
});

test("只允许补采当期作物，返回所选筛选条件的第一页和未筛选的匿名统计", async () => {
  const { store } = fixture();
  const { snapshot, candidates } = demoCollection("asia", "crops", now);
  const board = snapshot.board;
  const call = vi.fn(async () => {
    board.checkedAt[120027] = new Date(Date.now()).toISOString();
    return undefined;
  });
  const crops: BoardStore = {
    ...store,
    catalog: marketCatalog({ crops: [120027, 1], goods: [] }),
    snapshot: () => snapshot,
    candidates: async () => candidates,
    refresh: call,
  };
  const q = {
    ...refresh,
    category: "crops",
    itemId: 120027,
    version: board.version!,
    onlyWithCode: true,
  } as const;
  expect((await serveMarket({ ...q, itemId: 1 }, crops)).status).toBe(404);
  expect((await serveMarket({ ...q, version: "old" }, crops)).status).toBe(409);
  expect(call).not.toHaveBeenCalled();
  const result = await serveMarket(q, crops);
  expect(result.headers.get("Cache-Control")).toBe("private, no-store");
  expect(await result.json()).toMatchObject({
    page: 1,
    matchedPublisherCount: 6,
    asOf: new Date(now).toISOString(),
    item: { itemId: 120027, publisherCount: 9, withCodeCount: 6 },
  });
  vi.setSystemTime(Date.parse(board.contactUntil!));
  expect((await serveMarket(q, crops)).status).toBe(409);
  expect(call).toHaveBeenCalledOnce();
});
