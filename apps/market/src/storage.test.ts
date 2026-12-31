import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import { marketInterval } from "@loomix/schema/market";
import { marketCatalog } from "./catalog.ts";
import { MarketClient, CollectionError } from "./client.ts";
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
test("修订号变更立即清除旧会话、退避、字典和待查项，阻止旧任务回写", async () => {
  const run = store.start(3, "v1", now)!;
  const session = initialSession("global", "e_hyg_token=dummy");
  await store.saveSession(run, key, "v1", session);
  expect(await store.session(key, "v1")).toEqual(session);
  await store.save(run, "asia", demoCollection("asia", "crops", now), key);
  store.setDictionary("asia", "crops", { ids: [1], batch: "b", until: now + 10000 });
  store.db.kv.put("paused", true);
  store.db.kv.put("backoff", now + 10 * marketInterval);
  store.db.kv.put("lookups", [{ expires: now + marketInterval }]);
  const replaced = store.start(3, "v2", now)!;
  expect(store.active(replaced)).toBe(true);
  await store.saveSession(run, key, "v1", session);
  expect(await store.session(key, "v1")).toBeUndefined();
  expect(store.dictionary("asia", "crops")).toBeUndefined();
  expect(store.snapshot("asia", "crops")).toBeUndefined();
  expect(store.pending()).toEqual([]);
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
function prepare(slot = 4, allServers = false) {
  const run = store.start(slot, "v1", Date.now())!;
  const client = new MarketClient(
    "global",
    [],
    () => store.active(run),
    async () => {
      throw new Error("禁止联网");
    },
  );
  const collector = new Collector(store, run, client, catalog, key, (server) =>
    allServers || server === "asia" || server === "europe"
      ? { contacts: true, lookup: true }
      : undefined,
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
function pending() {
  for (const server of ["asia", "europe"] as const) {
    store.enqueue(
      {
        server,
        category: "furniture",
        itemId: 9,
        version: "v",
        kind: "lookup",
        onlyWithCode: false,
      },
      "10",
      now + marketInterval * 2,
    );
  }
}
test("国际服每轮复查上次末服，连续四轮让每服各优先一次", async () => {
  const first = new Set<string>();
  let last: string | undefined;
  for (let round = 0; round < 4; round++) {
    vi.setSystemTime(now + round * marketInterval);
    const { collector, start } = prepare(round + 4, true);
    await collector.runAll();
    const order = start.mock.calls.map(([server]) => server);
    expect(new Set(order)).toEqual(new Set(["asia", "tw-hk-mo", "europe", "america"]));
    expect(order).toHaveLength(4);
    if (last) expect(order[0]).toBe(last);
    first.add(order[0]);
    last = order.at(-1);
  }
  expect(first.size).toBe(4);
});
test("多服共享补查预算，先采集常规品类再查字典，只取实际命中的商品 ID", async () => {
  const { collector, list, options } = prepare();
  pending();
  await collector.runAll();
  expect(options.mock.calls.filter(([, category]) => category === "furniture")).toEqual([
    ["asia", "furniture", "桌子"],
  ]);
  expect(list.mock.calls.map(([s, c, id]) => [s, c, id ?? 0])).toEqual([
    ["asia", "crops", 1],
    ["asia", "furniture", 0],
    ["asia", "clothing", 0],
    ["asia", "furniture", 101],
    ["asia", "furniture", 102],
    ["europe", "crops", 1],
    ["europe", "furniture", 0],
    ["europe", "clothing", 0],
  ]);
  expect(store.snapshot("asia", "furniture")?.board.sample?.included).toBe(3);
  expect(store.snapshot("europe", "furniture")?.board.sample?.included).toBe(1);
  expect(
    store
      .pending()
      .filter((q) => !q.done)
      .map((q) => q.server),
  ).toEqual(["europe"]);
  expect(store.pending(now + marketInterval * 2)).toEqual([]);
});
test("可选补查混批时保留基础报价，单品类失败时其他品类照常发布", async () => {
  const { collector, list } = prepare();
  pending();
  const original = list.getMockImplementation()!;
  list.mockImplementation(async (s, c, id) => {
    if (s === "europe" && c === "clothing") throw new CollectionError("upstream");
    const result = await original(s, c, id);
    if (c === "furniture" && id) result.cur_batch_id++;
    return result;
  });
  await collector.runAll();
  expect(store.snapshot("asia", "furniture")?.board).toMatchObject({
    status: "fresh",
    sample: { included: 1 },
  });
  expect(store.snapshot("europe", "furniture")?.board.status).toBe("fresh");
  expect(store.snapshot("europe", "clothing")).toBeUndefined();
});
test("一个区服缺角色时继续其他区服，失效主会话和限流分别暂停与退避整个账号", async () => {
  const { collector, start } = prepare();
  start.mockRejectedValueOnce(new CollectionError("no_role"));
  await collector.runAll();
  expect(store.db.kv.get("missing/asia")).toBe(true);
  expect(store.snapshot("europe", "crops")?.board.status).toBe("fresh");
  start.mockRejectedValueOnce(new CollectionError("limited", now + 900000));
  await collector.runAll();
  expect(store.db.kv.get("backoff")).toBe(now + 900000);
  expect(store.start(5, "v1", now + marketInterval)).toBeUndefined();
  start.mockRejectedValueOnce(new CollectionError("login"));
  await collector.runAll();
  expect(store.db.kv.get("paused")).toBe(true);
  expect(store.start(6, "v1", now + 1_000_000)).toBeUndefined();
});
