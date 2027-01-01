import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import { marketInterval, marketUpdatedAt } from "@loomix/schema/market";
import { marketCatalog } from "./catalog.ts";
import { MarketClient, CollectionError } from "./client.ts";
import { AccountTasks } from "./tasks.ts";
import type { RefreshQuery } from "./request.ts";
import { Collector } from "./collector.ts";
import { demoCollection } from "./demo.ts";
import { initialSession, sessionKey } from "./session.ts";
import { collect, regions, type SourceList } from "./snapshot.ts";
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
    setAlarm: vi.fn(),
    kv: {
      get: (k: string) => structuredClone(state.get(k)),
      put: (k: string, value: unknown) => state.set(k, structuredClone(value)),
      delete: (k: string) => state.delete(k),
    },
    transactionSync: (fn: () => void) => {
      const previous = new Map(state);
      db.exec("BEGIN");
      try {
        fn();
        db.exec("COMMIT");
      } catch (error) {
        db.exec("ROLLBACK");
        state.clear();
        for (const [k, value] of previous) state.set(k, value);
        throw error;
      }
    },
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
  expect(await store.save(() => store.active(next), "asia", sample, key)).toBe(true);
  expect(await store.save(() => store.active(first), "asia", sample, key)).toBe(false);
  expect(
    await store.save(() => store.active(next), "asia", demoCollection("asia", "crops", now), key),
  ).toBe(false);
  store.finish(next);
  expect(store.active(next)).toBe(false);
  expect(store.start(2, "v1", Date.now())).toBeUndefined();
  expect(store.start(1, "older", Date.now())).toBeUndefined();
  expect(store.snapshot("asia", "crops")?.board.version).toBe(sample.snapshot.board.version);
});

test("整批过期时先拒绝读取，再由清理任务同时删除汇总和密文", async () => {
  const run = store.start(1, "v1", now)!;
  const sample = demoCollection("asia", "clothing", now);
  const version = sample.snapshot.board.version;
  await store.save(() => store.active(run), "asia", sample, key);
  expect(await store.candidates("asia", "clothing", version, key, 60618)).toEqual(
    sample.candidates.filter((row) => row.itemId === 60618),
  );
  expect(await store.candidates("europe", "clothing", version, key, 60618)).toEqual([]);
  expect(await store.candidates("asia", "clothing", "old", key, 60618)).toEqual([]);
  const summary = db.prepare("SELECT summary FROM batches").get()!.summary;
  expect(summary).not.toMatch(/Demo |test-|nickname|publishId|visitCode|uid/);
  for (const { uid, visitCode } of sample.candidates) {
    expect(summary).not.toContain(uid);
    if (visitCode) expect(summary).not.toContain(visitCode);
  }
  expect(db.prepare("SELECT data FROM offers").get()!.data).toBeInstanceOf(Uint8Array);
  const end = Date.parse(sample.snapshot.board.endsAt);
  expect(store.nextDeadline()).toBe(end);
  vi.setSystemTime(end - 1);
  expect(await store.candidates("asia", "clothing", version, key, 60274)).toHaveLength(2);
  vi.setSystemTime(end);
  expect(await store.candidates("asia", "clothing", version, key, 60618)).toEqual([]);
  expect(store.snapshot("asia", "clothing")).toBeUndefined();
  store.expire(Date.now());
  expect(store.nextDeadline()).toBeNull();
  expect(db.prepare("SELECT * FROM offers").get()).toBeUndefined();
});
test("凭据指纹变更立即清除旧会话、退避、字典和冷却，阻止旧任务回写", async () => {
  const run = store.start(3, "v1", now)!;
  const session = initialSession("global", "e_hyg_token=dummy");
  await store.saveSession(key, "v1", session, () => store.active(run));
  expect(await store.session(key, "v1")).toEqual(session);
  await store.save(() => store.active(run), "asia", demoCollection("asia", "crops", now), key);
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
  expect(db.prepare("SELECT * FROM offers").get()).toBeUndefined();
  expect(store.db.kv.get("attempts")).toBeUndefined();
});

test("单品跨块累积后可重启读取，分块写入失败时整笔回滚", async () => {
  const run = store.start(1, "v1", now)!;
  const sample = (start: number) => {
    const list: SourceList = {
      cur_batch_id: 1,
      cur_refresh_end_time: String(now / 1000 + 3600),
      entries: Array.from({ length: 300 }, (_, i) => ({
        batch_id: 1,
        publish_id: String(start + i),
        stale_period: false,
        publisher: { region_name: regions.asia, uid: String(start + i), nickname: "样例" },
        visit_code: "",
        item: { item_id: 1, category_l1: 0, price: i + 1 },
      })),
    };
    return collect("asia", "crops", [list], catalog, Date.now());
  };
  const first = sample(0);
  await store.save(() => store.active(run), "asia", first, key);
  vi.advanceTimersByTime(1000);
  const second = sample(300);
  db.exec(`CREATE TRIGGER reject_part BEFORE INSERT ON offers WHEN NEW.part > 0
    BEGIN SELECT RAISE(ABORT, '写入中断'); END`);
  await expect(store.save(() => store.active(run), "asia", second, key)).rejects.toThrow(
    "写入中断",
  );
  expect(store.snapshot("asia", "crops")).toEqual(first.snapshot);
  expect(await store.candidates("asia", "crops", first.snapshot.board.version, key, 1)).toEqual(
    first.candidates,
  );
  db.exec("DROP TRIGGER reject_part");
  expect(await store.save(() => store.active(run), "asia", second, key)).toBe(true);
  const reopened = new MarketStorage(store.db);
  const board = reopened.snapshot("asia", "crops")!.board;
  expect(board.items[0].publisherCount).toBe(600);
  const rows = await reopened.candidates("asia", "crops", board.version, key, 1);
  expect(rows).toEqual([...first.candidates, ...second.candidates]);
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
function prepare(account: "cn" | "global" = "global") {
  const client = MarketClient.prototype;
  const collector = new Collector(
    store,
    { key, cookie: "", account, fingerprint: "v1", demo: false },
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
  const logs = vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  const summaries = () =>
    logs.mock.calls
      .map(([entry]) => entry as unknown)
      .filter(
        (entry) =>
          typeof entry === "object" &&
          entry !== null &&
          "event" in entry &&
          entry.event === "market.collection",
      );
  return { collector, start, options, list, summaries };
}
function refreshQuery(category: RefreshQuery["category"] = "furniture"): RefreshQuery {
  const version = store.snapshot("asia", category)!.board.version;
  return {
    server: "asia",
    category,
    itemId: category === "crops" ? 1 : category === "clothing" ? 10 : 9,
    automatic: false,
    kind: "refresh",
    version,
  };
}

test("定时与手动补采在批次内累积，空样本和采集失败不覆盖旧报价，换批只清本品类", async () => {
  const { collector, list } = prepare();
  const original = list.getMockImplementation()!;
  let entries: SourceList["entries"] = [];
  let batch = 10;
  list.mockImplementation(async (server, category, id) => {
    const result = await original(server, category, id);
    if (server !== "asia" || category !== "crops") return result;
    return { ...result, cur_batch_id: batch, entries };
  });
  const crop = (uid: string, price: number, code: string, publish = uid) => ({
    batch_id: batch,
    publish_id: publish,
    stale_period: false,
    visit_code: code,
    publisher: { region_name: regions.asia, uid, nickname: "昵称" + uid },
    item: { item_id: 1, price, category_l1: 0 },
  });
  async function regular(slot: number, values: SourceList["entries"]) {
    entries = values;
    vi.setSystemTime(now + slot * marketInterval);
    await collector.runAll(Date.now());
  }
  const current = () => store.snapshot("asia", "crops")!.board;
  const offers = () => store.candidates("asia", "crops", current().version, key, 1);
  const best = crop("a", 17, "星空码");
  await regular(0, [best, crop("b", 12, "旧码")]);
  const first = refreshQuery("crops");
  const end = current().endsAt;
  vi.advanceTimersByTime(35_000);
  const changed = crop("b", 13, "", "新发布");
  changed.publisher.nickname = "新昵称";
  entries = [changed, crop("c", 16, "新码")];
  expect(await collector.refresh(first)).toBeUndefined();
  const checkedAt = new Date(Date.now()).toISOString();
  expect(current()).toMatchObject({
    version: first.version,
    checkedAt: { 1: checkedAt },
    items: [{ publisherCount: 3, withCodeCount: 2, minPrice: 13, maxPrice: 17 }],
  });
  expect(await offers()).toMatchObject([
    { uid: "a", lastSeenAt: new Date(now).toISOString() },
    { uid: "b", lastSeenAt: checkedAt, nickname: "新昵称", visitCode: null, price: 13 },
    { uid: "c", lastSeenAt: checkedAt },
  ]);
  vi.advanceTimersByTime(35_000);
  entries = [];
  expect(await collector.refresh(first)).toBeUndefined();
  expect(await offers()).toHaveLength(3);
  await regular(1, [crop("d", 14, ""), { ...crop("b", 12, "旧码"), stale_period: true }]);
  expect(current().version).not.toBe(first.version);
  expect(await collector.refresh(first)).toBe("refresh_required");
  expect(current().items[0]).toMatchObject({ publisherCount: 4, maxPrice: 17 });
  store.delay("asia", "crops");
  expect(current().status).toBe("delayed");
  expect(await offers()).toHaveLength(4);
  await regular(3, []);
  expect(current()).toMatchObject({ status: "fresh", endsAt: end });
  expect((await offers()).find((row) => row.uid === "a")?.lastSeenAt).toBe(
    new Date(now).toISOString(),
  );
  vi.advanceTimersByTime(35_000);
  entries = [{ ...best, stale_period: true }];
  expect(await collector.refresh(refreshQuery("crops"))).toBeUndefined();
  expect(current().items[0]).toMatchObject({ publisherCount: 3, maxPrice: 16, withCodeCount: 1 });
  expect((await offers()).some((row) => row.uid === "a")).toBe(false);
  batch++;
  await regular(4, [crop("e", 9, "")]);
  expect(current().checkedAt).toEqual({});
  expect(current().items).toEqual([expect.objectContaining({ publisherCount: 1, maxPrice: 9 })]);
  expect(await offers()).toMatchObject([{ uid: "e" }]);
  expect(store.snapshot("asia", "furniture")?.board.items).toHaveLength(1);
});

test("临近常规采集的补采在同批换版后继续冷却，单品更新时间取两次采集的较新值", async () => {
  const { collector, options } = prepare();
  await collector.runAll(now);
  const current = () => store.snapshot("asia", "furniture")!.board;
  const original = current().updatedAt;
  vi.setSystemTime(now + marketInterval - 10_000);
  const checked = new Date(Date.now()).toISOString();
  await collector.refresh(refreshQuery());
  expect(marketUpdatedAt(current(), 9)).toBe(checked);
  expect(marketUpdatedAt(current())).toBe(original);
  expect(marketUpdatedAt(current(), 10)).toBe(original);
  vi.setSystemTime(now + marketInterval);
  await collector.runAll(Date.now());
  expect(current().checkedAt[9]).toBe(checked);
  expect(marketUpdatedAt(current(), 9)).toBe(new Date(Date.now()).toISOString());
  options.mockClear();
  await collector.refresh(refreshQuery());
  expect(options).not.toHaveBeenCalled();
  vi.advanceTimersByTime(20_000);
  await collector.refresh(refreshQuery());
  expect(options).toHaveBeenCalledOnce();
});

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
test("主会话失效后仍可解密同批报价，禁止重新访问上游，到期后明细不可读", async () => {
  const { collector, start } = prepare();
  await collector.runAll(4 * marketInterval);
  const query = refreshQuery();
  const offers = () =>
    store.candidates(query.server, query.category, query.version, key, query.itemId);
  const before = await offers();
  expect(before).toHaveLength(1);
  const endsAt = store.snapshot(query.server, query.category)!.board.endsAt;
  start.mockClear();
  start.mockRejectedValueOnce(new CollectionError("login"));
  expect(await collector.refresh(query)).toBe("unavailable");
  expect(store.canRefresh()).toBe(false);
  expect(await collector.refresh(query)).toBe("unavailable");
  expect(await collector.refresh({ ...query, automatic: true })).toBe("unavailable");
  expect(start).toHaveBeenCalledOnce();
  expect(await offers()).toEqual(before);
  vi.setSystemTime(Date.parse(endsAt));
  expect(await offers()).toEqual([]);
});

test("同物品并发立即合并，只重查指定商品，保留当期版本与截止时间", async () => {
  const { collector, list, options } = prepare();
  await collector.runAll(4 * marketInterval);
  list.mockClear();
  options.mockClear();
  const board = store.snapshot("asia", "furniture")!.board;
  const q = refreshQuery();
  vi.setSystemTime(now + 10_000);
  await expect(
    Promise.all([collector.refresh(q), collector.refresh({ ...q, automatic: true })]),
  ).resolves.toEqual([undefined, undefined]);
  expect(options.mock.calls).toEqual([["asia", "furniture", "桌子"]]);
  expect(list.mock.calls.map(([, , id]) => id)).toEqual([101, 102, 103]);
  const updated = store.snapshot("asia", "furniture")!.board;
  expect(updated.version).toEqual(board.version);
  expect(updated.endsAt).toEqual(board.endsAt);
  expect(updated.updatedAt).toEqual(board.updatedAt);
  expect(updated.checkedAt[9]).toEqual(new Date(Date.now()).toISOString());
  expect(updated.items[0].publisherCount).toBe(4);
  const rows = await store.candidates("asia", "furniture", q.version, key, q.itemId);
  expect(rows.map((row) => row.goodsId)).toEqual([101, 101, 102, 103]);
  expect(await collector.refresh(q)).toBeUndefined();
  expect(options).toHaveBeenCalledOnce();
  vi.advanceTimersByTime(30_000);
  await collector.refresh({ ...q, automatic: true });
  expect(options).toHaveBeenCalledOnce();
  await collector.refresh(q);
  expect(options).toHaveBeenCalledTimes(2);
});
test("作物直接按物品 ID 补采，自动空结果冷却两分钟，手动三十秒后允许重采", async () => {
  const { collector, list, options } = prepare();
  await collector.runAll(4 * marketInterval);
  list.mockClear();
  options.mockClear();
  const q = { ...refreshQuery("crops"), automatic: true };
  await collector.refresh(q);
  expect(list.mock.calls).toEqual([["asia", "crops", 1]]);
  expect(options).not.toHaveBeenCalled();
  vi.advanceTimersByTime(31_000);
  await collector.refresh(q);
  expect(list).toHaveBeenCalledOnce();
  await collector.refresh({ ...q, automatic: false });
  expect(list).toHaveBeenCalledTimes(2);
  vi.advanceTimersByTime(120_000);
  await collector.refresh(q);
  expect(list).toHaveBeenCalledTimes(3);
});
test("字典未列出已知商品时合并其余商品，查询失败不误报刷新成功", async () => {
  const { collector, options, list } = prepare();
  await collector.runAll(4 * marketInterval);
  const q = refreshQuery();
  list.mockClear();
  options.mockResolvedValueOnce([102]);
  expect(await collector.refresh(q)).toBeUndefined();
  expect(list.mock.calls).toEqual([["asia", "furniture", 102]]);
  const before = store.snapshot("asia", "furniture");
  expect(before?.board.items[0].publisherCount).toBe(2);
  vi.advanceTimersByTime(31_000);
  list.mockClear();
  options.mockRejectedValueOnce(new CollectionError("upstream"));
  expect(await collector.refresh(q)).toBe("unavailable");
  expect(await collector.refresh(q)).toBe("rate_limited");
  expect(list).not.toHaveBeenCalled();
  expect(store.snapshot("asia", "furniture")).toEqual(before);
  vi.advanceTimersByTime(31_000);
  expect(await collector.refresh(q)).toBeUndefined();
  expect(list).toHaveBeenCalledTimes(3);
});
test("补采先发现新批次时停止提供对应旧版，其他品类和区服独立，限流暂停补采", async () => {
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
  expect(await collector.refresh(q)).toBe("refresh_required");
  expect(store.snapshot("asia", "furniture")).toBeUndefined();
  expect(await store.candidates("asia", "furniture", q.version, key, q.itemId)).toEqual([]);
  expect(store.snapshot("asia", "crops")?.board.status).toBe("fresh");
  expect(store.snapshot("europe", "furniture")?.board.status).toBe("fresh");
  expect(store.snapshot("europe", "clothing")).toBeUndefined();
  vi.advanceTimersByTime(31_000);
  start.mockRejectedValueOnce(new CollectionError("limited", Date.now() + 600000));
  const crop = refreshQuery("crops");
  expect(await collector.refresh(crop)).toBe("rate_limited");
  expect(await collector.refresh(crop)).toBe("unavailable");
  expect(store.canRefresh()).toBe(false);
});
test("无效截止时间、混服或品类不符的响应不能触发提前换批", async () => {
  const { collector, list } = prepare();
  const original = list.getMockImplementation()!;
  await collector.runAll(4 * marketInterval);
  const q = refreshQuery();
  const before = store.snapshot("asia", "furniture");
  const rows = await store.candidates("asia", "furniture", q.version, key, q.itemId);
  for (const issue of ["region", "category", "deadline"]) {
    const wrong = await original(issue === "region" ? "europe" : "asia", "furniture", 101);
    wrong.cur_batch_id++;
    if (issue === "category") wrong.entries[0].item.category_l1 = 5;
    if (issue === "deadline") wrong.cur_refresh_end_time = String(now / 1000);
    list.mockResolvedValueOnce(wrong);
    vi.advanceTimersByTime(31_000);
    expect(await collector.refresh(q)).toBe("unavailable");
    expect(store.snapshot("asia", "furniture")).toEqual(before);
    expect(await store.candidates("asia", "furniture", q.version, key, q.itemId)).toEqual(rows);
  }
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
  start.mockClear();
  await collector.runAll(7 * marketInterval);
  expect(start).not.toHaveBeenCalled();
  vi.advanceTimersByTime(700_000);
  start.mockRejectedValueOnce(new CollectionError("login"));
  await collector.runAll(8 * marketInterval);
  expect(store.db.kv.get("paused")).toBe(true);
  start.mockClear();
  await collector.runAll(9 * marketInterval);
  expect(start).not.toHaveBeenCalled();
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

test("换轮仅重试空菜市，跨三次闹钟后同批不重新排队，拿到字典立即停止", async () => {
  const { collector, list, options } = prepare();
  options.mockResolvedValue([]);
  await collector.runAll(4 * marketInterval);
  const start = Date.now();
  expect(store.nextDeadline()).toBe(start + 30000);
  list.mockClear();
  for (const elapsed of [30000, 90000, 210000]) {
    vi.setSystemTime(start + elapsed);
    expect(store.dueCrops(Date.now())).toContain("asia");
    await collector.retryCrops("asia");
    await collector.retryCrops("asia");
  }
  expect(list.mock.calls.map(([server, category]) => [server, category])).toEqual(
    Array(3).fill(["asia", "crops"]),
  );
  options.mockResolvedValue([1]);
  await collector.retryCrops("europe");
  expect(store.snapshot("europe", "crops")?.filterItemIds).toEqual([1]);
  options.mockResolvedValue([]);
  vi.setSystemTime(start + marketInterval);
  await collector.runAll(5 * marketInterval);
  expect(store.dueCrops(start + 2 * marketInterval)).not.toContain("asia");
  expect(store.dueCrops(start + 2 * marketInterval)).not.toContain("europe");
  store.expire(start + 1800000);
  expect(store.nextDeadline()).toBeNull();
});

test("等待菜市换轮时暂停账号或重置凭据，旧闹钟都不能继续发起请求", async () => {
  const { collector, start, options } = prepare();
  options.mockResolvedValue([]);
  await collector.runAll(4 * marketInterval);
  start.mockClear();
  vi.setSystemTime(Date.now() + 30000);
  store.db.kv.put("paused", true);
  await collector.retryCrops("asia");
  expect(store.dueCrops(Date.now())).not.toContain("asia");
  store.reset("v2");
  await collector.retryCrops("europe");
  expect(start).not.toHaveBeenCalled();
  expect(store.nextDeadline()).toBeNull();
});

test("按账号汇总写入结果，单品补采、重试和重复定时事件不产生额外汇总", async () => {
  const { collector, summaries, list } = prepare();
  await collector.runAll(now);
  await collector.runAll(now);
  await collector.refresh(refreshQuery());
  await collector.retryCrops("asia");
  expect(summaries()).toEqual([
    {
      message: "market.collection global success",
      event: "market.collection",
      account: "global",
      status: "success",
      scheduledAt: new Date(now).toISOString(),
      durationMs: 0,
      servers: 4,
      succeeded: 12,
      failed: 0,
      skipped: 0,
    },
  ]);
  vi.advanceTimersByTime(marketInterval);
  list.mockRejectedValueOnce(new CollectionError("upstream"));
  await collector.runAll(Date.now());
  expect(summaries()[1]).toMatchObject({
    status: "partial",
    reason: "upstream",
    succeeded: 11,
    failed: 1,
    skipped: 0,
  });
  vi.advanceTimersByTime(marketInterval);
  list.mockRejectedValue(new Error("sensitive details"));
  await collector.runAll(Date.now());
  expect(summaries()[2]).toMatchObject({ status: "failed", succeeded: 0, failed: 12, skipped: 0 });
  expect(JSON.stringify(summaries())).not.toContain("sensitive details");
});
test("暂停和退避持续按调度时段上报，无额外上游访问，退避结束后恢复", async () => {
  const { collector, start, summaries } = prepare();
  start.mockRejectedValueOnce(new CollectionError("limited", now + 2 * marketInterval));
  await collector.runAll(now);
  expect(summaries()[0]).toMatchObject({
    status: "backoff",
    reason: "limited",
    failed: 3,
    skipped: 9,
  });
  vi.advanceTimersByTime(marketInterval);
  await collector.runAll(Date.now());
  await collector.runAll(Date.now());
  expect(summaries()).toHaveLength(2);
  expect(summaries()[1]).toMatchObject({ status: "backoff", succeeded: 0, failed: 0, skipped: 12 });
  expect(start).toHaveBeenCalledOnce();
  vi.advanceTimersByTime(marketInterval);
  await collector.runAll(Date.now());
  expect(summaries()[2]).toMatchObject({ status: "success" });
  start.mockClear();
  start.mockRejectedValueOnce(new CollectionError("session"));
  for (const slot of [3, 4, 4]) {
    vi.setSystemTime(now + slot * marketInterval);
    await collector.runAll(Date.now());
  }
  expect(start).toHaveBeenCalledOnce();
  expect(summaries()).toHaveLength(5);
  expect(summaries()[3]).toMatchObject({ status: "paused", reason: "login_expired" });
  expect(summaries()[4]).toMatchObject({
    message: "market.collection global paused",
    status: "paused",
    reason: "login_expired",
    skipped: 12,
  });
});

test("国服中途登录失效保留已完成品类的计数，日志只含固定字段", async () => {
  const { collector, list, summaries } = prepare("cn");
  const original = list.getMockImplementation()!;
  list.mockImplementation(async (server, category, id) => {
    if (category === "furniture") throw new CollectionError("login");
    vi.advanceTimersByTime(250);
    return original(server, category, id);
  });
  await collector.runAll(now);
  expect(summaries()).toEqual([
    {
      event: "market.collection",
      message: "market.collection cn paused",
      account: "cn",
      status: "paused",
      reason: "login_expired",
      durationMs: 250,
      scheduledAt: new Date(now).toISOString(),
      servers: 1,
      succeeded: 1,
      failed: 2,
      skipped: 0,
    },
  ]);
});
