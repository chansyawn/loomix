import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import { serverIds } from "@loomix/schema/game-servers";
import {
  marketInterval,
  regularInterval,
  type CropOverview,
  hasMarketData,
  type ItemOffers,
} from "@loomix/schema/market";
import { nextCollection } from "./snapshot.ts";
import { demoCollection, demoItem, demoResponse } from "./demo.ts";
import { marketCatalog } from "@loomix/schema/market/catalog";
import { marketQuery, type RefreshQuery } from "@loomix/schema/market/request";
import { serveMarket, type BoardStore } from "./serve.ts";

const now = Date.UTC(2026, 11, 30, 15, 0, 5);
const url = "https://market.internal/api/market/v1/";
const request = (path: string, method = "GET") => new Request(url + path, { method });
const refresh: RefreshQuery = {
  kind: "refresh",
  onlyWithCode: false,
  server: "asia",
  category: "furniture",
  itemId: 1489,
  version: "v",
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(now);
});
afterEach(() => {
  vi.useRealTimers();
});

test("定时采集换版本，报价与联系方式共用本次调价时间", () => {
  const time = Date.parse("2026-12-31T20:07:00+08:00");
  const first = demoCollection("cn", "crops", time).snapshot;
  const next = demoCollection("cn", "crops", time + marketInterval).snapshot;
  expect(first.board.endsAt).toBe("2027-01-01T04:00:00.000Z");
  expect(next.board.version).not.toBe(first.board.version);
  expect(next.batchId).toBe(first.batchId);
  expect(next.board.endsAt).toBe(first.board.endsAt);
});

test("首小时结束后按整刻钟换版，缓存、更新计划和延迟状态共用同一边界", async () => {
  const time = Date.parse("2026-12-31T21:00:00+08:00");
  const snapshot = demoCollection("cn", "crops", time).snapshot;
  const { store } = fixture();
  store.snapshot = () => snapshot;
  const query = { kind: "crops", server: "cn" } as const;
  const next = time + regularInterval;
  expect(demoCollection("cn", "crops", next - 1).snapshot.board.version).toBe(
    snapshot.board.version,
  );
  expect(demoCollection("cn", "crops", next).snapshot.board.version).not.toBe(
    snapshot.board.version,
  );
  const before = await serveMarket(query, store, next - 9_500);
  expect(before.headers.get("Cache-Control")).toContain("s-maxage=9");
  expect(await before.json()).toMatchObject({
    crops: { status: "fresh", nextCollectionAt: new Date(next).toISOString() },
  });
  const after = await serveMarket(query, store, next);
  expect(after.headers.get("Cache-Control")).toBe("private, no-store");
  expect(await after.json()).toMatchObject({ crops: { status: "delayed" } });
});

test("空菜市已有作物名单时，汇总缓存和页面复查时间不超过快速重试时间", async () => {
  const { store } = fixture();
  const snapshot = demoCollection("cn", "crops", now).snapshot;
  snapshot.board.items = [];
  store.snapshot = () => snapshot;
  store.cropRetryAt = () => now + 30_000;
  const res = await serveMarket({ kind: "crops", server: "cn" }, store, now);
  expect(res.headers.get("Cache-Control")).toContain("s-maxage=30");
  expect(await res.json()).toMatchObject({
    crops: { status: "fresh", items: [], nextCollectionAt: new Date(now + 30_000).toISOString() },
  });
});

test("正常两次调价的一天，每服菜市调度 112 轮，商店每类 96 轮", () => {
  const start = Date.parse("2026-12-31T12:00:00+08:00");
  const end = start + 24 * 3_600_000;
  for (const category of ["crops", "furniture", "clothing"] as const) {
    let rounds = 0;
    for (let time = start; time < end;) {
      const { snapshot } = demoCollection("cn", category, time);
      expect(Date.parse(snapshot.board.updatedAt)).toBe(time);
      const next = nextCollection(snapshot);
      expect(next).toBeGreaterThan(time);
      time = next;
      rounds++;
    }
    expect(rounds).toBe(category === "crops" ? 112 : 96);
  }
});

test("演示菜市在服务器时间 12 点和 20 点换批，家具和服饰在 6 点换批", () => {
  for (const [server, category, boundary, hours] of [
    ["cn", "crops", "2026-12-31T12:00:00+08:00", 8],
    ["europe", "crops", "2026-12-31T20:00:00+01:00", 16],
    ["america", "furniture", "2026-12-31T06:00:00-05:00", 24],
    ["asia", "clothing", "2026-12-31T06:00:00+08:00", 24],
  ] as const) {
    const time = Date.parse(boundary);
    const before = demoCollection(server, category, time - 1).snapshot;
    const after = demoCollection(server, category, time).snapshot;
    expect(before.board.endsAt).toBe(new Date(time).toISOString());
    expect(after.batchId).not.toBe(before.batchId);
    expect(after.board.endsAt).toBe(new Date(time + hours * 3_600_000).toISOString());
  }
});

test("五服演示 UID 和星空码格式接近市集样本，换版和重复补采时保持稳定", () => {
  const catalog = marketCatalog({ crops: [120027], goods: [[1, 1489, "furniture", true]] });
  const ids = new Set<string>();
  for (const server of serverIds) {
    const query = { ...refresh, server } as const;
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

test("五服的汇总只有公开字段，一次读完单品明细，过期版本不能读取", async () => {
  for (const server of serverIds) {
    const root = server + "/crops";
    const overview = await demoResponse(request(root));
    const raw = await overview.text();
    expect(raw).not.toMatch(/nickname|uid|visitCode|Demo |batchId|sample|coverage/);
    const { crops } = JSON.parse(raw) as CropOverview;
    if (!hasMarketData(crops)) throw new Error("缺少演示行情");
    expect(Object.keys(crops).sort()).toEqual([
      "canRefresh",
      "checkedAt",
      "endsAt",
      "filterItemIds",
      "items",
      "nextCollectionAt",
      "status",
      "updatedAt",
      "version",
    ]);
    expect(crops.items).toHaveLength(3);
    const path = root + "/120027/offers?version=" + crops.version;
    const all = await demoResponse(request(path));
    expect(all.headers.get("Cache-Control")).toBe("private, no-store");
    const full = (await all.json()) as ItemOffers;
    expect(Object.keys(full).sort()).toEqual([
      "category",
      "endsAt",
      "itemId",
      "offers",
      "server",
      "updatedAt",
      "version",
    ]);
    expect(full).toMatchObject({
      server,
      itemId: 120027,
      version: crops.version,
      endsAt: crops.endsAt,
    });
    expect(full.offers).toHaveLength(9);
    expect(full.offers[0].lastSeenAt).toBe(crops.updatedAt);
    expect(full.offers[0]).not.toHaveProperty("publishId");
    const item = (await (
      await demoResponse(request(path + "&onlyWithCode=true"))
    ).json()) as ItemOffers;
    expect(item.offers).toHaveLength(6);
    expect(item.offers.every((offer) => offer.visitCode && offer.uid && offer.nickname)).toBe(true);
    for (const { uid, visitCode } of item.offers) {
      expect(raw).not.toContain(uid);
      if (visitCode) expect(raw).not.toContain(visitCode);
    }
    expect((await demoResponse(request(root + "/120027/offers?version=old"))).status).toBe(409);
  }
});

test("独立预览对未采样商品提供空列表和补采，真实服务仍拒绝未映射的物品", async () => {
  const { board, store } = fixture();
  const prefix = "asia/furniture/12345/";
  const suffix = "?version=" + board.version;
  const empty = await demoResponse(request(prefix + "offers" + suffix));
  expect(await empty.json()).toMatchObject({ offers: [] });
  const fresh = await demoResponse(request(prefix + "refresh" + suffix, "POST"));
  expect(fresh.status).toBe(200);
  expect(await fresh.json()).toEqual({
    server: "asia",
    category: "furniture",
    version: board.version,
    updatedAt: new Date(now).toISOString(),
    checkedAt: new Date(now).toISOString(),
    itemId: 12345,
    endsAt: board.endsAt,
    offers: [],
    item: null,
  });
  expect(
    (await serveMarket({ ...refresh, itemId: 12345, version: board.version }, store)).status,
  ).toBe(404);
  expect((await demoResponse(request("asia/furniture/60618/offers" + suffix))).status).toBe(404);
});

test("商店单品按发布者去重，筛选星空码返回完整子集", async () => {
  const { snapshot } = demoCollection("cn", "clothing", now);
  const path = "cn/clothing/60618/offers?version=" + snapshot.board.version;
  const full = (await (await demoResponse(request(path))).json()) as ItemOffers;
  const coded = (await (
    await demoResponse(request(path + "&onlyWithCode=true"))
  ).json()) as ItemOffers;
  expect(full.category).toBe("clothing");
  expect(new Set(full.offers.map((offer) => offer.uid)).size).toBe(12);
  expect(coded.offers).toHaveLength(8);
  expect(coded.offers).toEqual(full.offers.filter((offer) => offer.visitCode));
});

test("仅接受四种路由和各自的参数，拒绝旧路径、分页、重复键、错误方法与上游 ID", () => {
  for (const path of [
    "asia/crops?refresh=1",
    "world/crops",
    "cn/shop/",
    "cn/shop?url=elsewhere",
    "cn/crops/offers?version=v",
    "cn/crops/1/offers",
    "cn/crops/1/offers?version=a&version=b",
    "asia/crops/1/offers?version=v&onlyWithCode=1",
    "asia/crops/-3/offers?version=a",
    "cn/crops/1/offers?version=v&page=1",
    "cn/crops/1/offers?version=v&priceOrder=asc",
    "cn/crops/4/offers?version=v&all=true",
    "cn/clothing/4/offers?version=v&automatic=true",
    "cn/furniture/4/offers?version=v&goodsId=1",
    "cn/clothing/3/refresh?version=v",
  ])
    expect(marketQuery(request(path)), path).toBeInstanceOf(Response);
  for (const path of [
    "cn/furniture/4/offers?version=v",
    "cn/crops/offers?version=v",
    "cn/furniture/4/refresh?version=v&page=2",
    "cn/furniture/4/refresh?version=v&automatic=true",
    "cn/crops/4/refresh?version=v",
    "cn/furniture/4/refresh?version=v&onlyWithCode=1",
    "cn/furniture/4/refresh?version=v&onlyWithCode=true&onlyWithCode=false",
    "cn/crops/4/refresh?version=v&automatic=true&automatic=true",
  ])
    expect(marketQuery(request(path, "POST")), path).toBeInstanceOf(Response);
  expect(
    marketQuery(
      new Request(url + "cn/furniture/4/refresh?version=v", { method: "POST", body: "x" }),
    ),
  ).toBeInstanceOf(Response);
  expect(
    marketQuery(request("cn/furniture/4/refresh?version=v&onlyWithCode=true", "POST")),
  ).toMatchObject({ kind: "refresh", onlyWithCode: true });
  expect(marketQuery(request("cn/furniture/4/refresh?version=v", "POST"))).toEqual({
    kind: "refresh",
    onlyWithCode: false,
    server: "cn",
    category: "furniture",
    version: "v",
    itemId: 4,
  });
});

function fixture() {
  const pages = demoCollection("asia", "furniture", now);
  const { board } = pages.snapshot;
  const store: BoardStore = {
    supported: () => true,
    canRefresh: () => true,
    catalog: marketCatalog({
      crops: [1],
      goods: [
        [1, 1489, "furniture", true],
        [2, 7, "furniture", true],
      ],
    }),
    snapshot: () => pages.snapshot,
    candidates: () => pages.candidates,
    refresh: vi.fn(async () => undefined),
  };
  return { board, store };
}
test("近期带码人数足够时直接返回已有分享，不排队或写入单查时间", async () => {
  const { store, board } = fixture();
  const q = { ...refresh, version: board.version };
  const item = board.items.find((row) => row.itemId === q.itemId)!;
  item.publisherCount = item.withCodeCount = 5;
  item.enoughCodesUntil = new Date(now + 60_000).toISOString();
  const response = await serveMarket(q, store);
  expect(await response.json()).toMatchObject({ checkedAt: null, item });
  expect(store.refresh).not.toHaveBeenCalled();
  vi.advanceTimersByTime(60_000);
  await serveMarket(q, store);
  expect(store.refresh).toHaveBeenCalledOnce();
});

test("商店分类命中仍允许首次单查，仅在十五分钟内复用结果", async () => {
  const { board, store } = fixture();
  const q = { ...refresh, version: board.version };
  await serveMarket(q, store);
  board.checkedAt[q.itemId] = new Date(now - 180000).toISOString();
  await serveMarket(q, store);
  expect(store.refresh).toHaveBeenCalledOnce();
  vi.advanceTimersByTime(regularInterval - 180000);
  await serveMarket(q, store);
  expect(store.refresh).toHaveBeenCalledTimes(2);
});
test("菜市无作物时等待，有字典无报价时仍可选择作物", async () => {
  const { store } = fixture();
  const { snapshot } = demoCollection("asia", "crops", now);
  snapshot.board.items = [];
  snapshot.filterItemIds = [];
  store.snapshot = () => snapshot;
  const q = { kind: "crops", server: "asia" } as const;
  const result = await serveMarket(q, store, now);
  expect(await result.json()).toMatchObject({ crops: { status: "pending" } });
  expect(result.headers.get("cache-control")).toContain("no-store");
  snapshot.filterItemIds = [1];
  expect(await (await serveMarket(q, store, now)).json()).toMatchObject({
    crops: { status: "fresh", filterItemIds: [1], items: [] },
  });
});
test("暂停采集不影响有效明细，停用区服则拒绝明细和补采", async () => {
  const { board, store } = fixture();
  const q = { ...refresh, version: board.version };
  const get = { ...q, kind: "offers", onlyWithCode: false } as const;
  expect((await serveMarket(q, store)).status).toBe(200);
  board.checkedAt[q.itemId] = new Date(now).toISOString();
  expect((await serveMarket({ ...q }, store)).status).toBe(200);
  expect(store.refresh).toHaveBeenCalledOnce();
  expect((await serveMarket({ ...q, itemId: 7 }, store)).status).toBe(200);
  expect(store.refresh).toHaveBeenCalledTimes(2);
  const paused = { ...store, canRefresh: () => false };
  expect((await serveMarket(q, paused)).status).toBe(503);
  expect(store.refresh).toHaveBeenCalledTimes(2);
  const normal = await serveMarket(get, store);
  expect(await (await serveMarket(get, paused)).json()).toEqual(await normal.json());
  const disabled = { ...store, supported: () => false };
  expect((await serveMarket(q, disabled)).status).toBe(403);
  expect((await serveMarket(get, disabled)).status).toBe(403);
  expect((await serveMarket({ ...get, itemId: 999 }, store)).status).toBe(404);
  expect(await (await serveMarket({ ...get, itemId: 7 }, store)).json()).toMatchObject({
    offers: [],
  });
});

test("授权、版本或有效期不符时不读取明细", async () => {
  const { board, store } = fixture();
  const q = { ...refresh, version: board.version, kind: "offers", onlyWithCode: false } as const;
  store.candidates = vi.fn(store.candidates);
  expect((await serveMarket(q, { ...store, supported: () => false })).status).toBe(403);
  expect((await serveMarket({ ...q, version: "old" }, store)).status).toBe(409);
  vi.setSystemTime(Date.parse(board.endsAt));
  expect((await serveMarket(q, store)).status).toBe(409);
  expect(store.candidates).not.toHaveBeenCalled();
});

test("等待上游补采期间停用、过期或切版时拒绝旧结果", async () => {
  for (const change of ["disabled", "expired", "version"]) {
    vi.setSystemTime(now);
    const { board, store } = fixture();
    const query = { ...refresh, version: board.version };
    store.refresh = async () => {
      if (change === "disabled") store.supported = () => false;
      if (change === "expired") vi.setSystemTime(Date.parse(board.endsAt));
      if (change === "version") board.version = "changed";
      return undefined;
    };
    expect((await serveMarket(query, store)).status, change).toBe(
      change === "disabled" ? 403 : 409,
    );
  }
});

test("缓存不跨采集和换批，暂停或更新延迟时不缓存，换轮后只返回状态", async () => {
  const { store, board } = fixture();
  const shop = { kind: "shop", server: "asia" } as const;
  const ttl = async () => (await serveMarket(shop, store)).headers.get("Cache-Control");
  expect(await ttl()).toContain("max-age=0, s-maxage=60");
  const paused = { ...store, canRefresh: () => false };
  expect((await serveMarket(shop, paused)).headers.get("Cache-Control")).toBe("private, no-store");
  expect(await (await serveMarket(shop, paused)).json()).toMatchObject({
    furniture: { status: "fresh", canRefresh: false, items: board.items },
  });
  vi.setSystemTime(Date.parse(board.updatedAt) + regularInterval - 9500);
  expect(await ttl()).toContain("s-maxage=9");
  vi.setSystemTime(now + regularInterval);
  expect(await ttl()).toBe("private, no-store");
  expect(await (await serveMarket(shop, store)).json()).toMatchObject({
    furniture: { status: "delayed", canRefresh: true, endsAt: board.endsAt, items: board.items },
  });
  vi.setSystemTime(now + 4 * marketInterval);
  const query = {
    ...refresh,
    version: board.version,
    kind: "offers",
    onlyWithCode: false,
  } as const;
  expect((await serveMarket(query, paused)).status).toBe(200);
  vi.setSystemTime(Date.parse(board.endsAt));
  expect((await serveMarket(query, paused)).status).toBe(409);
  for (const supported of [true, false]) {
    const result = await serveMarket(shop, { ...store, supported: () => supported });
    const empty = { status: supported ? "pending" : "unsupported" };
    expect(await result.json()).toEqual({
      server: "asia",
      furniture: empty,
      clothing: empty,
    });
  }
});

test("商店单查返回与明细一致的报价，带码筛选不改变汇总", async () => {
  const { store, board } = fixture();
  store.refresh = async (q) => {
    board.checkedAt[q.itemId] = new Date(now).toISOString();
    return undefined;
  };
  const query = { ...refresh, version: board.version };
  const result = await serveMarket(query, store);
  expect(result.headers.get("Cache-Control")).toBe("private, no-store");
  expect(await result.json()).toMatchObject({
    item: { itemId: 1489, publisherCount: 2 },
    checkedAt: new Date(now).toISOString(),
  });
  for (const onlyWithCode of [true, false]) {
    const filtered = { ...query, onlyWithCode };
    const details = (await (
      await serveMarket({ ...filtered, kind: "offers" }, store)
    ).json()) as ItemOffers;
    expect(details.offers).toHaveLength(onlyWithCode ? 1 : 2);
    expect(await (await serveMarket(filtered, store)).json()).toEqual({
      ...details,
      checkedAt: board.checkedAt[query.itemId],
      item: board.items.find((row) => row.itemId === query.itemId),
    });
  }
  expect(await (await serveMarket({ ...query, itemId: 7 }, store)).json()).toMatchObject({
    item: null,
    offers: [],
  });
});

test("补采等待期间过期的星空码不进入带码明细", async () => {
  const { board, store } = fixture();
  const rows = store.candidates("furniture", refresh.itemId);
  store.candidates = () =>
    rows.map((row) => ({ ...row, visitCodeExpiresAt: new Date(now + 1000).toISOString() }));
  store.refresh = async () => {
    vi.advanceTimersByTime(1000);
    return undefined;
  };
  const response = await serveMarket(
    { ...refresh, version: board.version, onlyWithCode: true },
    store,
  );
  expect(await response.json()).toMatchObject({ offers: [], item: { itemId: refresh.itemId } });
});

test("菜市只能读取本轮作物", async () => {
  const { store } = fixture();
  const { snapshot } = demoCollection("asia", "crops", now);
  const crops = {
    ...store,
    catalog: marketCatalog({ crops: [120027, 1], goods: [] }),
    snapshot: () => snapshot,
  };
  const q = {
    kind: "offers",
    server: "asia",
    category: "crops",
    itemId: 120027,
    version: snapshot.board.version,
    onlyWithCode: false,
  } as const;
  expect((await serveMarket({ ...q, itemId: 1 }, crops)).status).toBe(404);
  expect((await serveMarket(q, crops)).status).toBe(200);
});

test("单品、平台和队列均返回对应范围，等待时间向上取整", async () => {
  const { board, store } = fixture();
  const query = { ...refresh, version: board.version };
  for (const [reason, scope] of [
    ["platform", "platform"],
    ["backoff", "platform"],
    ["item", "item"],
    ["queue_timeout", "item"],
    ["queue_full", "item"],
  ] as const) {
    const response = await serveMarket(query, {
      ...store,
      refresh: async () => ({ reason, retryAt: Date.now() + 11001 }),
    });
    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("12");
    expect(response.headers.get("X-Loomix-Limit-Scope")).toBe(scope);
    expect(await response.json()).toEqual({ code: "rate_limited" });
  }
});
