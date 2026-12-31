import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import { marketInterval } from "@loomix/schema/market";
import { marketCatalog } from "./catalog.ts";
import { MarketClient, CollectionError } from "./client.ts";
import { AccountTasks } from "./tasks.ts";
import type { RefreshQuery } from "./request.ts";
import { Collector } from "./collector.ts";
import { demoCollection } from "./demo.ts";
import { initialSession, sessionKey } from "./session.ts";
import { regions, type SourceList } from "./snapshot.ts";
import { MarketStorage } from "./storage.ts";

const now = Date.UTC(2026, 11, 30, 15, 10);
const key = await sessionKey(btoa("K".repeat(32)));
let db: DatabaseSync;
let store: MarketStorage;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(now);
  db = new DatabaseSync(":memory:");
  const state = new Map<string, unknown>();
  // 用 Node 自带 SQLite 执行真实 SQL，只适配 DO 的同步游标和二进制表示。
  store = new MarketStorage({
    kv: {
      get: (k: string) => structuredClone(state.get(k)),
      put: (k: string, value: unknown) => state.set(k, structuredClone(value)),
      delete: (k: string) => state.delete(k),
    },
    transactionSync: (fn: () => void) => fn(),
    sql: {
      exec: (query: string, ...args: (string | number | ArrayBuffer | null)[]) => {
        const params: SQLInputValue[] = args.map((arg) =>
          arg instanceof ArrayBuffer ? new Uint8Array(arg) : arg,
        );
        const rows = db.prepare(query).all(...params);
        return {
          toArray: () =>
            rows.map((row) =>
              Object.fromEntries(
                Object.entries(row).map(([k, v]) => [
                  k,
                  v instanceof Uint8Array ? v.slice().buffer : v,
                ]),
              ),
            ),
        };
      },
    },
  } as unknown as DurableObjectStorage);
});
afterEach(() => {
  db.close();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

test("同账号重复事件、租约内并发、旧时段与迟到结果都不覆盖当前任务", async () => {
  const first = store.start(1, "v1", now)!;
  expect(store.active(first)).toBe(true);
  expect(store.start(1, "v1", now)).toBeUndefined();
  expect(store.start(2, "v1", now)).toBeUndefined();
  vi.setSystemTime(now + marketInterval);
  const next = store.start(2, "v1", Date.now())!;
  expect(store.active(first)).toBe(false);
  store.finish(first);
  expect(store.active(next)).toBe(true);
  const sample = demoCollection("asia", "crops", Date.now());
  expect(await store.save(next, "asia", sample, key)).toBe(true);
  expect(await store.save(first, "asia", sample, key)).toBe(false);
  expect(await store.save(next, "asia", demoCollection("asia", "crops", now), key)).toBe(false);
  store.finish(next);
  expect(store.active(next)).toBe(false);
  expect(store.start(2, "v1", Date.now())).toBeUndefined();
  expect(store.start(1, "older", Date.now())).toBeUndefined();
  expect(store.snapshot("asia", "crops")?.board.version).toBe(sample.snapshot.board.version);
});

test("密文与汇总原子替换，先拒绝读过期身份，再由清理任务删除密文", async () => {
  const run = store.start(1, "v1", now)!;
  const sample = demoCollection("asia", "clothing", now);
  const version = sample.snapshot.board.version!;
  await store.save(run, "asia", sample, key);
  expect(await store.candidates("asia", "clothing", version, key)).toEqual(sample.candidates);
  expect(await store.candidates("europe", "clothing", version, key)).toEqual([]);
  expect(await store.candidates("asia", "clothing", "old", key)).toEqual([]);
  const row = () => db.prepare("SELECT summary,contacts FROM snapshots").get()!;
  expect(row().summary).not.toContain("DEMO-");
  expect(row().contacts).toBeInstanceOf(Uint8Array);
  vi.setSystemTime(now + marketInterval);
  expect(await store.candidates("asia", "clothing", version, key)).toEqual([]);
  store.expire(Date.now());
  expect(row().contacts).toBeNull();
});
test("凭据指纹变更立即清除旧会话、退避、字典和冷却，阻止旧任务回写", async () => {
  const run = store.start(3, "v1", now)!;
  const session = initialSession("global", "e_hyg_token=dummy");
  await store.saveSession(key, "v1", session, () => store.active(run));
  expect(await store.session(key, "v1")).toEqual(session);
  await store.save(run, "asia", demoCollection("asia", "crops", now), key);
  store.setDictionary("asia", "crops", { ids: [1], batch: "b", until: now + 10000 });
  store.db.kv.put("paused", true);
  store.db.kv.put("backoff", now + 10 * marketInterval);
  store.db.kv.put("attempts", [{ time: now }]);
  const replaced = store.start(3, "v2", now)!;
  expect(store.active(replaced)).toBe(true);
  await store.saveSession(key, "v1", session, () => store.active(run));
  expect(await store.session(key, "v1")).toBeUndefined();
  expect(store.dictionary("asia", "crops")).toBeUndefined();
  expect(store.snapshot("asia", "crops")).toBeUndefined();
  expect(store.db.kv.get("attempts")).toBeUndefined();
});

const catalog = marketCatalog({
  crops: [1],
  goods: [
    [101, 9, "furniture"],
    [102, 9, "furniture"],
    [103, 9, "furniture"],
    [104, 10, "clothing"],
  ],
  names: { 9: "桌子", 10: "服饰" },
});
function prepare() {
  const client = MarketClient.prototype;
  const collector = new Collector(
    store,
    { key, cookie: "", account: "global", fingerprint: "v1", demo: false },
    catalog,
    new AccountTasks(),
  );
  const start = vi.spyOn(client, "start").mockResolvedValue(undefined);
  vi.spyOn(client, "categories").mockResolvedValue([]);
  const options = vi
    .spyOn(client, "options")
    .mockImplementation(async (_server, category) =>
      category === "crops" ? [1] : [101, 102, 103, 999],
    );
  const list = vi.spyOn(client, "list").mockImplementation(async (server, category, id) => {
    const base: SourceList = {
      cur_batch_id: 10,
      cur_refresh_end_time: String(now / 1000 + 1800),
      entries: [],
    };
    if (category === "furniture")
      base.entries.push({
        batch_id: 10,
        publish_id: "example-" + (id || 0),
        visit_code: "",
        stale_period: false,
        publisher: {
          region_name: regions[server],
          uid: "seller-" + (id || 0),
          nickname: "Example",
        },
        item: { item_id: id || 101, price: 12, category_l1: 4, category_l2: 44 },
      });
    return base;
  });
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  return { collector, start, options, list };
}
function refreshQuery(category: RefreshQuery["category"] = "furniture"): RefreshQuery {
  const version = store.snapshot("asia", category)!.board.version!;
  return {
    server: "asia",
    category,
    itemId: category === "crops" ? 1 : category === "clothing" ? 10 : 9,
    onlyWithCode: false,
    ifEmpty: false,
    kind: "refresh",
    version,
  };
}
test("国际服每轮复查上次末服，连续四轮让每服各优先一次", async () => {
  const first = new Set<string>();
  let last: string | undefined;
  const { collector, start } = prepare();
  for (let round = 0; round < 4; round++) {
    vi.setSystemTime(now + round * marketInterval);
    start.mockClear();
    await collector.runAll((round + 4) * marketInterval);
    const order = start.mock.calls.map(([server]) => server);
    expect(new Set(order)).toEqual(new Set(["asia", "tw-hk-mo", "europe", "america"]));
    expect(order).toHaveLength(4);
    if (last) expect(order[0]).toBe(last);
    first.add(order[0]);
    last = order.at(-1);
  }
  expect(first.size).toBe(4);
});
test("同物品并发立即合并，只重查指定商品，保留当期版本与联系方式截止时间", async () => {
  const { collector, list, options } = prepare();
  await collector.runAll(4 * marketInterval);
  list.mockClear();
  options.mockClear();
  const board = store.snapshot("asia", "furniture")!.board;
  const q = refreshQuery();
  vi.setSystemTime(now + 10_000);
  await expect(
    Promise.all([collector.refresh(q), collector.refresh({ ...q, onlyWithCode: true })]),
  ).resolves.toEqual([undefined, undefined]);
  expect(options.mock.calls).toEqual([["asia", "furniture", "桌子"]]);
  expect(list.mock.calls.map(([, , id]) => id)).toEqual([101, 102, 103]);
  const updated = store.snapshot("asia", "furniture")!.board;
  expect(updated.version).toEqual(board.version);
  expect(updated.contactUntil).toEqual(board.contactUntil);
  expect(updated.asOf).toEqual(board.asOf);
  expect(updated.checkedAt[9]).toEqual(new Date(Date.now()).toISOString());
  expect(updated.items[0].publisherCount).toBe(3);
  const rows = await store.candidates("asia", "furniture", q.version, key);
  expect(rows.map((row) => row.goodsId)).toEqual([101, 102, 103]);
  expect(await collector.refresh(q)).toBeUndefined();
  expect(options).toHaveBeenCalledOnce();
  vi.advanceTimersByTime(30_000);
  await collector.refresh({ ...q, ifEmpty: true });
  expect(options).toHaveBeenCalledOnce();
  await collector.refresh(q);
  expect(options).toHaveBeenCalledTimes(2);
});
test("作物直接按物品 ID 补采，自动空结果冷却两分钟，手动三十秒后允许重采", async () => {
  const { collector, list, options } = prepare();
  await collector.runAll(4 * marketInterval);
  list.mockClear();
  options.mockClear();
  const q = { ...refreshQuery("crops"), ifEmpty: true };
  await collector.refresh(q);
  expect(list.mock.calls).toEqual([["asia", "crops", 1]]);
  expect(options).not.toHaveBeenCalled();
  vi.advanceTimersByTime(31_000);
  await collector.refresh(q);
  expect(list).toHaveBeenCalledOnce();
  await collector.refresh({ ...q, ifEmpty: false });
  expect(list).toHaveBeenCalledTimes(2);
  vi.advanceTimersByTime(120_000);
  await collector.refresh(q);
  expect(list).toHaveBeenCalledTimes(3);
});
test("字典遗漏已知商品保留原报价，失败后的冷却不会误报刷新成功", async () => {
  const { collector, options, list } = prepare();
  await collector.runAll(4 * marketInterval);
  const before = store.snapshot("asia", "furniture");
  const q = refreshQuery();
  list.mockClear();
  options.mockResolvedValueOnce([102]);
  expect(await collector.refresh(q)).toBe("unavailable");
  expect(await collector.refresh(q)).toBe("rate_limited");
  expect(list).not.toHaveBeenCalled();
  expect(store.snapshot("asia", "furniture")).toEqual(before);
  vi.advanceTimersByTime(31_000);
  expect(await collector.refresh(q)).toBeUndefined();
  expect(list).toHaveBeenCalledTimes(3);
});
test("补采换批、品类错误及单品失败不污染原快照，账号限流暂停补采", async () => {
  const { collector, list, start } = prepare();
  const original = list.getMockImplementation()!;
  list.mockImplementation(async (s, c, id) => {
    if (s === "europe" && c === "clothing") throw new CollectionError("upstream");
    const result = await original(s, c, id);
    if (c === "furniture" && id) result.cur_batch_id++;
    return result;
  });
  await collector.runAll(4 * marketInterval);
  const q = refreshQuery();
  const before = store.snapshot("asia", "furniture");
  expect(await collector.refresh(q)).toBe("refresh_required");
  expect(store.snapshot("asia", "furniture")).toEqual(before);
  expect(store.snapshot("europe", "furniture")?.board.status).toBe("fresh");
  expect(store.snapshot("europe", "clothing")).toBeUndefined();
  vi.advanceTimersByTime(31_000);
  start.mockRejectedValueOnce(new CollectionError("limited", Date.now() + 600000));
  expect(await collector.refresh(q)).toBe("rate_limited");
  expect(await collector.refresh(q)).toBe("disabled");
  expect(store.available()).toBe(false);
});
test("缺角色只跳过该服，每轮重新发现角色，主会话失效和限流隔离到对应账号", async () => {
  const { collector, start } = prepare();
  start.mockRejectedValueOnce(new CollectionError("no_role"));
  await collector.runAll(4 * marketInterval);
  expect(store.db.kv.get("missing/asia")).toBe(true);
  expect(store.snapshot("europe", "crops")?.board.status).toBe("fresh");
  vi.advanceTimersByTime(marketInterval);
  await collector.runAll(5 * marketInterval);
  expect(store.db.kv.get("missing/asia")).toBeUndefined();
  start.mockRejectedValueOnce(new CollectionError("limited", now + 900000));
  await collector.runAll(6 * marketInterval);
  expect(store.db.kv.get("backoff")).toBe(now + 900000);
  expect(store.start(7, "v1", Date.now())).toBeUndefined();
  vi.advanceTimersByTime(700_000);
  start.mockRejectedValueOnce(new CollectionError("login"));
  await collector.runAll(8 * marketInterval);
  expect(store.db.kv.get("paused")).toBe(true);
  expect(store.start(9, "v1", Date.now())).toBeUndefined();
});
test("账号预算给手动操作预留容量，不同物品和区服共享额度", async () => {
  const { collector } = prepare();
  await collector.runAll(4 * marketInterval);
  const q = refreshQuery();
  for (let itemId = 0; itemId < 4; itemId++)
    expect(store.reserve({ ...q, itemId }, "10", true, now)).toBeTypeOf("object");
  expect(store.reserve(q, "10", true, now)).toBe("limited");
  expect(store.reserve(q, "10", false, now)).toBeTypeOf("object");
  expect(store.reserve({ ...q, server: "europe" }, "10", false, now)).toBeTypeOf("object");
  expect(store.reserve({ ...q, server: "america" }, "10", false, now)).toBe("limited");
  expect(store.reserve({ ...q, server: "america" }, "10", false, now + 60_000)).toBeTypeOf(
    "object",
  );
});
