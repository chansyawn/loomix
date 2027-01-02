import { expect, test, vi } from "vite-plus/test";
import { marketInterval, shopCheckInterval, marketUpdatedAt } from "@loomix/schema/market";
import { CollectionError } from "./client.ts";
import { demoCollection } from "./demo.ts";
import { collect, regions, type SourceList } from "./snapshot.ts";
import { MarketStorage } from "./storage.ts";
import { db, store, catalog, now, prepare, refreshQuery } from "./market-fixtures.ts";

test("同账号重复事件、租约内并发、旧时段与迟到结果都不覆盖当前任务", async () => {
  const first = store.start(1, now)!;
  expect(store.active(first)).toBe(true);
  expect(store.start(1, now)).toBeUndefined();
  expect(store.start(2, now)).toBeUndefined();
  vi.setSystemTime(now + marketInterval);
  const next = store.start(2, Date.now())!;
  expect(store.active(first)).toBe(false);
  store.finish(first);
  expect(store.active(next)).toBe(true);
  const sample = demoCollection("asia", "crops", Date.now());
  expect(await store.save(() => store.active(next), "asia", sample)).toBe(true);
  expect(await store.save(() => store.active(first), "asia", sample)).toBe(false);
  expect(
    await store.save(() => store.active(next), "asia", demoCollection("asia", "crops", now)),
  ).toBe(false);
  store.finish(next);
  expect(store.active(next)).toBe(false);
  expect(store.start(2, Date.now())).toBeUndefined();
  expect(store.start(1, Date.now())).toBeUndefined();
  expect(store.snapshot("asia", "crops")?.board.version).toBe(sample.snapshot.board.version);
});

test("旧快照同批更新时采用已知的最早采集时间，避免重新进入首小时", async () => {
  const old = demoCollection("cn", "crops", now - 900_000);
  delete old.snapshot.firstCollectedAt;
  await store.save(() => true, "cn", old);
  const next = demoCollection("cn", "crops", now);
  await store.save(() => true, "cn", next);
  expect(store.snapshot("cn", "crops")?.firstCollectedAt).toBe(next.snapshot.firstCollectedAt);
});

test("整批过期时先拒绝读取，再由清理任务同时删除汇总和明细", async () => {
  const run = store.start(1, now)!;
  const sample = demoCollection("asia", "clothing", now);
  await store.save(() => store.active(run), "asia", sample);
  expect(store.candidates("asia", "clothing", 60618)).toEqual(
    sample.candidates.filter((row) => row.itemId === 60618),
  );
  expect(store.candidates("europe", "clothing", 60618)).toEqual([]);
  const summary = db.prepare("SELECT summary FROM batches").get()!.summary;
  expect(summary).not.toMatch(/Demo |test-|nickname|publishId|visitCode|uid/);
  for (const { uid, visitCode } of sample.candidates) {
    expect(summary).not.toContain(uid);
    if (visitCode) expect(summary).not.toContain(visitCode);
  }
  const { data } = db.prepare("SELECT data FROM offers WHERE item=60618").get()!;
  expect(typeof data).toBe("string");
  expect(JSON.parse(String(data))).toEqual(sample.candidates.filter((row) => row.itemId === 60618));
  const end = Date.parse(sample.snapshot.board.endsAt);
  expect(store.nextDeadline()).toBe(end);
  vi.setSystemTime(end - 1);
  expect(store.candidates("asia", "clothing", 60274)).toHaveLength(2);
  vi.setSystemTime(end);
  expect(store.candidates("asia", "clothing", 60618)).toEqual([]);
  expect(store.snapshot("asia", "clothing")).toBeUndefined();
  store.expire(Date.now());
  expect(store.nextDeadline()).toBeNull();
  expect(db.prepare("SELECT * FROM offers").get()).toBeUndefined();
});
test("更新 Cookie 保留本轮行情与冷却，停用最后一个授权账号即清理", async () => {
  const { pool, collector } = await prepare();
  await collector.runAll(now);
  const [record] = pool.view().accounts;
  const before = store.snapshot("asia", "furniture");
  expect(before).toBeDefined();
  store.db.kv.put("attempts", [{ time: now }]);
  expect(
    await pool.change({ action: "edit", id: record.id, data: { cookie: "cookie_token=two" } }),
  ).toEqual({ ok: true });
  expect(store.snapshot("asia", "furniture")).toEqual(before);
  expect(store.db.kv.get("attempts")).toEqual([{ time: now }]);
  await pool.change({ action: "edit", id: record.id, data: { enabled: false } });
  expect(pool.supported("asia")).toBe(false);
  expect(store.snapshot("asia", "furniture")).toBeUndefined();
  expect(db.prepare("SELECT * FROM offers").get()).toBeUndefined();
});
test("单品跨块累积后可重启读取，分块写入失败时整笔回滚", async () => {
  const run = store.start(1, now)!;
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
  await store.save(() => store.active(run), "asia", first);
  vi.advanceTimersByTime(1000);
  const second = sample(300);
  db.exec(`CREATE TRIGGER reject_part BEFORE INSERT ON offers WHEN NEW.part > 0
    BEGIN SELECT RAISE(ABORT, '写入中断'); END`);
  await expect(store.save(() => store.active(run), "asia", second)).rejects.toThrow("写入中断");
  expect(store.snapshot("asia", "crops")).toEqual(first.snapshot);
  expect(store.candidates("asia", "crops", 1)).toEqual(first.candidates);
  db.exec("DROP TRIGGER reject_part");
  expect(await store.save(() => store.active(run), "asia", second)).toBe(true);
  const reopened = new MarketStorage(store.db);
  const board = reopened.snapshot("asia", "crops")!.board;
  expect(board.items[0].publisherCount).toBe(600);
  const rows = reopened.candidates("asia", "crops", 1);
  expect(rows).toEqual([...first.candidates, ...second.candidates]);
});

test("补采写入失败时保留原报价、单查时间和未完成的限流记录", async () => {
  const { collector } = await prepare();
  await collector.runAll(now);
  const q = refreshQuery();
  const before = store.snapshot(q.server, q.category);
  const rows = store.candidates(q.server, q.category, q.itemId);
  db.exec(`CREATE TRIGGER reject_refresh BEFORE INSERT ON offers
    BEGIN SELECT RAISE(ABORT, '写入中断'); END`);
  expect(await collector.refresh(q)).toBe("unavailable");
  expect(store.snapshot(q.server, q.category)).toEqual(before);
  expect(store.candidates(q.server, q.category, q.itemId)).toEqual(rows);
  expect(await collector.refresh(q)).toEqual({ reason: "item", retryAt: now + 30_000 });
});

test("菜市定时采集在批次内累积，空样本和采集失败不覆盖旧报价，换批只清本品类", async () => {
  const { collector, list } = await prepare();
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
  const offers = () => store.candidates("asia", "crops", 1);
  const best = crop("a", 17, "星空码");
  await regular(0, [best, crop("b", 12, "旧码")]);
  const first = current().version;
  const end = current().endsAt;
  vi.advanceTimersByTime(35_000);
  const changed = crop("b", 13, "", "新发布");
  changed.publisher.nickname = "新昵称";
  await regular(1, [changed, crop("c", 16, "新码")]);
  const checkedAt = new Date(Date.now()).toISOString();
  expect(current()).toMatchObject({
    checkedAt: {},
    items: [{ publisherCount: 3, withCodeCount: 2, maxPrice: 17 }],
  });
  expect(offers()).toMatchObject([
    { uid: "a", lastSeenAt: new Date(now).toISOString() },
    { uid: "b", lastSeenAt: checkedAt, nickname: "新昵称", visitCode: null, price: 13 },
    { uid: "c", lastSeenAt: checkedAt },
  ]);
  await regular(2, [crop("d", 14, ""), { ...crop("b", 12, "旧码"), stale_period: true }]);
  expect(current().version).not.toBe(first);
  expect(current().items[0]).toMatchObject({ publisherCount: 4, maxPrice: 17 });
  store.delay("asia", "crops");
  expect(current().status).toBe("delayed");
  expect(offers()).toHaveLength(4);
  await regular(3, []);
  expect(current()).toMatchObject({ status: "fresh", endsAt: end });
  expect(offers().find((row) => row.uid === "a")?.lastSeenAt).toBe(new Date(now).toISOString());
  await regular(4, [{ ...best, stale_period: true }]);
  expect(current().items[0]).toMatchObject({ publisherCount: 3, maxPrice: 16, withCodeCount: 1 });
  expect(offers().some((row) => row.uid === "a")).toBe(false);
  batch++;
  await regular(5, [crop("e", 9, "")]);
  expect(current().checkedAt).toEqual({});
  expect(current().items).toEqual([expect.objectContaining({ publisherCount: 1, maxPrice: 9 })]);
  expect(offers()).toMatchObject([{ uid: "e" }]);
  expect(store.snapshot("asia", "furniture")?.board.items).toHaveLength(1);
});

test("临近常规采集的补采在同批换版后继续冷却，单品更新时间取两次采集的较新值", async () => {
  const { collector, list } = await prepare();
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
  list.mockClear();
  await collector.refresh(refreshQuery());
  expect(list).not.toHaveBeenCalled();
  vi.advanceTimersByTime(shopCheckInterval - 10_000);
  await collector.refresh(refreshQuery());
  expect(list).toHaveBeenCalledOnce();
});

test("国际服每轮复查上次末服，连续四轮让每服各优先一次", async () => {
  const first = new Set<string>();
  let last: string | undefined;
  const { collector, start } = await prepare();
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
test("主会话失效后仍可读取同批报价，禁止重新访问上游，到期后明细不可读", async () => {
  const { collector, pool, start } = await prepare();
  await collector.runAll(4 * marketInterval);
  const query = refreshQuery();
  const offers = () => store.candidates(query.server, query.category, query.itemId);
  const before = offers();
  expect(before).toHaveLength(1);
  const endsAt = store.snapshot(query.server, query.category)!.board.endsAt;
  start.mockClear();
  start.mockRejectedValueOnce(new CollectionError("login"));
  expect(await collector.refresh(query)).toBe("unavailable");
  expect(pool.available("asia")).toBe(false);
  expect(await collector.refresh(query)).toBe("unavailable");
  expect(start).toHaveBeenCalledOnce();
  expect(offers()).toEqual(before);
  vi.setSystemTime(Date.parse(endsAt));
  expect(offers()).toEqual([]);
});

test("跨等级已有五名近期带码玩家时不切服、不占用额度，旧汇总也按明细复核", async () => {
  const { collector, list, start } = await prepare("cn");
  const original = list.getMockImplementation()!;
  list.mockImplementation(async (server, category, id) => {
    const result = await original(server, category, id);
    if (category === "furniture" && !id) {
      const entry = result.entries[0];
      result.entries = Array.from({ length: 5 }, (_, i) => ({
        ...entry,
        item: { ...entry.item, item_id: 101 + (i % 3) },
        publish_id: "p" + i,
        visit_code: "code" + i,
        publisher: { ...entry.publisher, uid: "uid" + i },
      }));
    }
    return result;
  });
  await collector.runAll(now);
  const q = refreshQuery("furniture", "cn");
  start.mockClear();
  list.mockClear();
  const snapshot = store.snapshot("cn", "furniture")!;
  expect(snapshot.board.items[0].enoughCodesUntil).toBe(new Date(now + 30 * 60_000).toISOString());
  await collector.refresh(q);
  delete snapshot.board.items[0].enoughCodesUntil;
  db.prepare("UPDATE batches SET summary=? WHERE key=?").run(
    JSON.stringify(snapshot),
    "cn/furniture",
  );
  await collector.refresh(q);
  expect(start).not.toHaveBeenCalled();
  expect(list).not.toHaveBeenCalled();
  expect(store.db.kv.get("attempts")).toBeUndefined();
  expect(store.snapshot("cn", "furniture")?.board.checkedAt).toEqual({});
});

test("同物品并发立即合并，只查三级商品并保留低等级分享，保留当期版本与截止时间", async () => {
  const { collector, list, options } = await prepare();
  await collector.runAll(4 * marketInterval);
  list.mockClear();
  options.mockClear();
  const board = store.snapshot("asia", "furniture")!.board;
  const q = refreshQuery();
  vi.setSystemTime(now + 10_000);
  await expect(Promise.all([collector.refresh(q), collector.refresh(q)])).resolves.toEqual([
    undefined,
    undefined,
  ]);
  expect(options).not.toHaveBeenCalled();
  expect(list.mock.calls).toEqual([["asia", "furniture", 103]]);
  const updated = store.snapshot("asia", "furniture")!.board;
  expect(updated.version).toEqual(board.version);
  expect(updated.endsAt).toEqual(board.endsAt);
  expect(updated.updatedAt).toEqual(board.updatedAt);
  expect(updated.checkedAt[9]).toEqual(new Date(Date.now()).toISOString());
  expect(updated.items[0].publisherCount).toBe(2);
  const rows = store.candidates("asia", "furniture", q.itemId);
  expect(rows.map((row) => row.goodsId)).toEqual([101, 103]);
  expect(await collector.refresh(q)).toBeUndefined();
  expect(list).toHaveBeenCalledOnce();
  vi.advanceTimersByTime(shopCheckInterval - 1);
  await collector.refresh(q);
  expect(list).toHaveBeenCalledOnce();
  vi.advanceTimersByTime(1);
  await collector.refresh(q);
  expect(list).toHaveBeenCalledTimes(2);
});
test("商店单查为空也复用十五分钟，不消耗后续平台额度", async () => {
  const { collector, list, options } = await prepare();
  await collector.runAll(now);
  list.mockClear();
  options.mockClear();
  const q = refreshQuery("clothing");
  await collector.refresh(q);
  vi.advanceTimersByTime(shopCheckInterval - 1);
  await collector.refresh(q);
  expect(list.mock.calls).toEqual([["asia", "clothing", 104]]);
  expect(options).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  await collector.refresh(q);
  expect(list).toHaveBeenCalledTimes(2);
});

test("首次补齐全部分类，首小时每五分钟查作物，每刻钟查商店，缺失的分类提前补齐", async () => {
  const { collector, list } = await prepare("cn");
  const round = async (n: number) => {
    list.mockClear();
    vi.setSystemTime(now + n * marketInterval);
    await collector.runAll(Date.now());
    return list.mock.calls.map(([, category]) => category);
  };
  const all = ["crops", "furniture", "clothing"];
  expect(await round(0)).toEqual(all);
  expect(await round(1)).toEqual(all);
  expect(await round(2)).toEqual(["crops"]);
  store.discardBatch("cn", "furniture", "10");
  expect(await round(3)).toEqual(["crops", "furniture"]);
  expect(await round(4)).toEqual(all);
});
test("三级商店单查失败触发短暂冷却，查询失败不误报刷新成功", async () => {
  const { collector, list } = await prepare();
  await collector.runAll(4 * marketInterval);
  const q = refreshQuery();
  list.mockClear();
  expect(await collector.refresh(q)).toBeUndefined();
  expect(list.mock.calls).toEqual([["asia", "furniture", 103]]);
  const before = store.snapshot("asia", "furniture");
  expect(before?.board.items[0].publisherCount).toBe(2);
  vi.advanceTimersByTime(shopCheckInterval);
  list.mockClear();
  list.mockRejectedValueOnce(new CollectionError("upstream"));
  expect(await collector.refresh(q)).toBe("unavailable");
  expect(await collector.refresh(q)).toEqual({ reason: "item", retryAt: Date.now() + 30_000 });
  expect(list).toHaveBeenCalledOnce();
  expect(store.snapshot("asia", "furniture")).toEqual(before);
  vi.advanceTimersByTime(31_000);
  expect(await collector.refresh(q)).toBeUndefined();
  expect(list).toHaveBeenCalledTimes(2);
});
test("补采先发现新批次时停止提供对应旧版，其他品类和区服独立，限流暂停补采", async () => {
  const { collector, list, start } = await prepare();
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
  expect(store.candidates("asia", "furniture", q.itemId)).toEqual([]);
  expect(store.snapshot("asia", "crops")?.board.status).toBe("fresh");
  expect(store.snapshot("europe", "furniture")?.board.status).toBe("fresh");
  expect(store.snapshot("europe", "clothing")).toBeUndefined();
  vi.advanceTimersByTime(31_000);
  start.mockRejectedValueOnce(new CollectionError("limited", Date.now() + 600000));
  const clothing = refreshQuery("clothing");
  expect(await collector.refresh(clothing)).toEqual({
    reason: "backoff",
    retryAt: Date.now() + 600000,
  });
  expect(await collector.refresh(clothing)).toBe("unavailable");
  expect(store.canRefresh()).toBe(false);
});
test("首小时结束按整刻钟采集，空闲不切服，失败仅重试对应品类，换批重新加速", async () => {
  const { collector, list, start, summaries } = await prepare("cn");
  const original = list.getMockImplementation()!;
  let batch = 10;
  let fail = "";
  list.mockImplementation(async (server, category, id) => {
    if (category === fail) throw new CollectionError("upstream");
    const result = await original(server, category, id);
    result.cur_refresh_end_time = String(now / 1000 + 4 * 3600);
    if (category === "crops") result.cur_batch_id = batch;
    return result;
  });
  const at = async (minutes: number, lag = 0) => {
    const scheduled = now + minutes * 60_000;
    vi.setSystemTime(scheduled + lag);
    list.mockClear();
    start.mockClear();
    await collector.runAll(scheduled);
    return list.mock.calls.map(([, category]) => category);
  };
  const all = ["crops", "furniture", "clothing"];
  expect(await at(0, 5000)).toEqual(all);
  for (let minute = 5; minute < 60; minute += 5) expect(await at(minute)).toContain("crops");
  expect(await at(60)).toEqual([]);
  expect(await at(65)).toEqual(all);
  expect(await at(70)).toEqual([]);
  expect(start).not.toHaveBeenCalled();
  expect(summaries().at(-1)).toMatchObject({
    status: "success",
    succeeded: 0,
    failed: 0,
    skipped: 3,
  });
  fail = "furniture";
  expect(await at(80)).toEqual(all);
  fail = "";
  expect(await at(85)).toEqual(["furniture"]);
  expect(await at(90)).toEqual([]);
  fail = "crops";
  expect(await at(95)).toEqual(all);
  fail = "";
  expect(await at(100)).toEqual(["crops"]);
  expect(await at(105)).toEqual([]);
  batch++;
  // 提前换批时，先发现旧字典失效，再按新字典取价。
  expect(await at(110)).toEqual(["crops", ...all]);
  expect(await at(115)).toEqual(["crops"]);
});

test("无效截止时间、混服或品类不符的响应不能触发提前换批", async () => {
  const { collector, list } = await prepare();
  const original = list.getMockImplementation()!;
  await collector.runAll(4 * marketInterval);
  const q = refreshQuery();
  const before = store.snapshot("asia", "furniture");
  const rows = store.candidates("asia", "furniture", q.itemId);
  for (const issue of ["region", "category", "deadline"]) {
    const wrong = await original(issue === "region" ? "europe" : "asia", "furniture", 101);
    wrong.cur_batch_id++;
    if (issue === "category") wrong.entries[0].item.category_l1 = 5;
    if (issue === "deadline") wrong.cur_refresh_end_time = String(now / 1000);
    list.mockResolvedValueOnce(wrong);
    vi.advanceTimersByTime(31_000);
    expect(await collector.refresh(q)).toBe("unavailable");
    expect(store.snapshot("asia", "furniture")).toEqual(before);
    expect(store.candidates("asia", "furniture", q.itemId)).toEqual(rows);
  }
});
test("缺角色只跳过该服，验证时重新发现角色，主会话失效时暂停账号，限流时暂停平台", async () => {
  const { collector, pool, start } = await prepare();
  start.mockRejectedValueOnce(new CollectionError("no_role"));
  await collector.runAll(4 * marketInterval);
  expect(pool.supported("asia")).toBe(false);
  expect(store.snapshot("europe", "crops")?.board.status).toBe("fresh");
  vi.advanceTimersByTime(marketInterval);
  await collector.runAll(5 * marketInterval);
  await pool.change({ action: "verify", id: pool.view().accounts[0].id });
  expect(pool.supported("asia")).toBe(true);
  start.mockRejectedValueOnce(new CollectionError("limited", now + 900000));
  await collector.runAll(6 * marketInterval);
  expect(store.db.kv.get("backoff")).toBe(now + 900000);
  start.mockClear();
  await collector.runAll(7 * marketInterval);
  expect(start).not.toHaveBeenCalled();
  vi.advanceTimersByTime(700_000);
  start.mockRejectedValueOnce(new CollectionError("login"));
  await collector.runAll(8 * marketInterval);
  expect(pool.view().accounts[0].paused).toBe(true);
  start.mockClear();
  await collector.runAll(9 * marketInterval);
  expect(start).not.toHaveBeenCalled();
});
test("平台额度按任务开始时间计算，各区服和商品共用每分钟八次", async () => {
  const { collector } = await prepare();
  await collector.runAll(now);
  const q = refreshQuery();
  for (let itemId = 1; itemId <= 8; itemId++)
    expect(store.reserve({ ...q, itemId }, "10", now)).toHaveProperty("key");
  expect(store.reserve({ ...q, server: "america" }, "10", now + 59_999)).toEqual({
    reason: "platform",
    retryAt: now + 60_000,
  });
  expect(store.reserve({ ...q, server: "america" }, "10", now + 60_000)).toHaveProperty("key");
});
test("已知当期作物但没有报价，仍按 30、60、120 秒重试且不重复查询字典", async () => {
  const { collector, options, list } = await prepare("cn");
  await collector.runAll(now);
  expect(store.snapshot("cn", "crops")?.filterItemIds).toEqual([1]);
  list.mockClear();
  for (const elapsed of [30_000, 90_000, 210_000]) {
    vi.setSystemTime(now + elapsed);
    await collector.retryCrops("cn");
  }
  expect(list.mock.calls).toEqual(Array(3).fill(["cn", "crops", 1]));
  expect(options).toHaveBeenCalledOnce();
  expect(store.dueCrops(now + marketInterval)).toEqual([]);
});

test("换轮仅重试空菜市，跨三次闹钟后同批不重新排队，拿到报价立即停止", async () => {
  const { collector, list, options } = await prepare();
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
  list.mockResolvedValueOnce({
    cur_batch_id: 10,
    cur_refresh_end_time: String(now / 1000 + 1800),
    entries: [
      {
        batch_id: 10,
        publish_id: "crop",
        stale_period: false,
        visit_code: "",
        publisher: { region_name: regions.europe, uid: "seller", nickname: "星友" },
        item: { item_id: 1, price: 20, category_l1: 0 },
      },
    ],
  });
  await collector.retryCrops("europe");
  expect(store.snapshot("europe", "crops")?.board.items).toHaveLength(1);
  expect(store.snapshot("europe", "crops")?.filterItemIds).toEqual([1]);
  options.mockResolvedValue([]);
  vi.setSystemTime(start + marketInterval);
  await collector.runAll(5 * marketInterval);
  expect(store.dueCrops(start + 2 * marketInterval)).not.toContain("asia");
  expect(store.dueCrops(start + 2 * marketInterval)).not.toContain("europe");
  store.expire(start + 1800000);
  expect(store.nextDeadline()).toBeNull();
});

test("等待菜市换轮时停用或删除账号，旧闹钟都不能继续发起请求", async () => {
  const { collector, pool, start, options } = await prepare();
  options.mockResolvedValue([]);
  await collector.runAll(4 * marketInterval);
  start.mockClear();
  vi.setSystemTime(Date.now() + 30000);
  const id = pool.view().accounts[0].id;
  await pool.change({ action: "edit", id, data: { enabled: false } });
  await collector.retryCrops("asia");
  expect(store.dueCrops(Date.now())).not.toContain("asia");
  await pool.change({ action: "delete", id });
  await collector.retryCrops("europe");
  expect(start).not.toHaveBeenCalled();
  expect(store.nextDeadline()).toBeNull();
});

test("按平台汇总写入结果，单品补采、重试和重复定时事件不产生额外汇总", async () => {
  const { collector, summaries, list } = await prepare();
  await collector.runAll(now);
  await collector.runAll(now);
  await collector.refresh(refreshQuery());
  await collector.retryCrops("asia");
  expect(summaries()).toEqual([
    {
      message: "market.collection global success",
      event: "market.collection",
      platform: "global",
      status: "success",
      scheduledAt: new Date(now).toISOString(),
      durationMs: 0,
      servers: 4,
      supported: 4,
      assigned: 4,
      unassigned: [],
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
  expect(summaries()[2]).toMatchObject({ status: "failed", succeeded: 0, failed: 4, skipped: 8 });
  expect(JSON.stringify(summaries())).not.toContain("sensitive details");
});
test("暂停和退避持续按调度时段上报，无额外上游访问，退避结束后恢复", async () => {
  const { collector, start, summaries } = await prepare();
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
  const { collector, list, summaries } = await prepare("cn");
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
      platform: "cn",
      status: "paused",
      reason: "login_expired",
      durationMs: 250,
      scheduledAt: new Date(now).toISOString(),
      servers: 1,
      supported: 1,
      assigned: 0,
      unassigned: ["cn"],
      succeeded: 1,
      failed: 2,
      skipped: 0,
    },
  ]);
});

test("平台额度用完时不伪造单查时间；慢请求按开始时间释放平台额度", async () => {
  const { collector, list } = await prepare();
  await collector.runAll(now);
  const q = refreshQuery();
  for (let itemId = 1; itemId <= 8; itemId++) store.reserve({ ...q, itemId }, "10", now);
  list.mockClear();
  const before = store.snapshot(q.server, q.category);
  expect(await collector.refresh(q)).toEqual({ reason: "platform", retryAt: now + 60_000 });
  expect(store.snapshot(q.server, q.category)).toEqual(before);
  expect(list).not.toHaveBeenCalled();
  expect(console.log).toHaveBeenCalledWith(
    expect.objectContaining({ message: "market.refresh global platform" }),
  );
  vi.advanceTimersByTime(60_000);
  const original = list.getMockImplementation()!;
  list.mockImplementationOnce(async (...args) => {
    vi.advanceTimersByTime(15_000);
    return original(...args);
  });
  expect(await collector.refresh(q)).toBeUndefined();
  expect(list).toHaveBeenCalledOnce();
  expect(store.snapshot(q.server, q.category)?.board.checkedAt[q.itemId]).toBe(
    new Date(now + 75_000).toISOString(),
  );
  expect(store.reserve({ ...q, itemId: 8 }, "10", now + 120_000)).toHaveProperty("key");
  expect(
    store.db.kv.get<{ time: number }[]>("attempts")?.find((a) => a.time === now + 75_000),
  ).toBeUndefined();
});
