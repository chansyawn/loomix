import { expect, test, vi } from "vite-plus/test";
import { marketInterval } from "@loomix/schema/market";
import { assignments } from "./account.ts";
import { AccountPool } from "./account-pool.ts";
import { CollectionError, MarketClient } from "./client.ts";
import { Collector } from "./collector.ts";
import { decryptSession, sessionKey } from "./session.ts";
import { serveMarket, type BoardStore } from "./serve.ts";
import { catalog, db, store, key, now, prepare, refreshQuery } from "./market-fixtures.ts";

test("按角色覆盖和负载分配，国服主备、国际服均分", async () => {
  const { pool, add } = await prepare();
  expect(await add("second")).toEqual({ ok: true });
  const [first, second] = pool.view().accounts;
  expect(first.assigned).toHaveLength(2);
  expect(second.assigned).toHaveLength(2);
  expect(new Set([...first.assigned, ...second.assigned]).size).toBe(4);
  expect(
    assignments(
      [
        { ...first, servers: ["cn"] },
        { ...second, servers: ["cn"] },
      ],
      ["cn"],
    ).get("cn"),
  ).toBe(first.id);
  const plan = assignments([first, { ...second, servers: ["asia"] }], pool.servers);
  expect(plan.get("asia")).toBe(second.id);
});

test("新会话验证通过才覆盖，失败和重复角色都不影响已有账号，列表不返回私有字段", async () => {
  const { pool, add, target } = await prepare("cn");
  const before = pool.view();
  const { id } = before.accounts[0];
  expect(before.accounts[0].exclusive).toEqual(["cn"]);
  const name = "credentials/cn/" + id;
  const encrypted = store.db.kv.get<ArrayBuffer>(name)!;
  expect(new TextDecoder().decode(encrypted)).not.toContain("cookie_token");
  expect(JSON.stringify(before)).not.toMatch(/cookie|token|roles|game_uid|session|credentials/i);
  expect(await add("primary")).toEqual({ ok: false, error: "duplicate" });
  target.mockRejectedValueOnce(new CollectionError("no_role"));
  expect(await add("other")).toEqual({ ok: false, error: "no_role" });
  target.mockRejectedValueOnce(new CollectionError("login"));
  expect(
    await pool.change({ action: "edit", id, data: { label: "改名", cookie: "ltoken=invalid" } }),
  ).toEqual({ ok: false, error: "login" });
  expect(pool.view()).toEqual(before);
  expect(store.db.kv.get(name)).toEqual(encrypted);
  expect(await pool.change({ action: "edit", id, data: { label: "新备注" } })).toEqual({
    ok: true,
  });
  expect(store.db.kv.get(name)).toEqual(encrypted);
  expect(await pool.change({ action: "delete", id })).toEqual({ ok: true });
  expect(pool.view().accounts).toEqual([]);
  expect(store.db.kv.get(name)).toBeUndefined();
  expect(await pool.change({ action: "verify", id })).toEqual({ ok: false, error: "not_found" });
});

test("并行添加同一角色时只保存一份，备用账号按天检查，暂停或停用后不再自动重试", async () => {
  const { pool, add, target } = await prepare("cn");
  const results = await Promise.all([add("secondary"), add("secondary")]);
  expect(results.filter((x) => x.ok)).toHaveLength(1);
  const [primary, secondary] = pool.view().accounts;
  await pool.change({ action: "edit", id: primary.id, data: { enabled: false } });
  target.mockClear();
  await pool.recheckRoles(Infinity);
  expect(target).not.toHaveBeenCalled();
  vi.setSystemTime(now + 86_400_000);
  target.mockRejectedValueOnce(new CollectionError("login"));
  await pool.recheckRoles(Infinity);
  expect(target).toHaveBeenCalledOnce();
  expect(pool.view().accounts[1].paused).toBe(true);
  vi.setSystemTime(now + 2 * 86_400_000);
  await pool.recheckRoles(Infinity);
  expect(target).toHaveBeenCalledOnce();
  expect(
    await pool.change({
      action: "edit",
      id: secondary.id,
      data: { cookie: "cookie_token=restored" },
    }),
  ).toEqual({ ok: true });
  expect(pool.plan().get("cn")).toBe(secondary.id);
});

test("国服主账号中途失效，只切到备用账号续采剩余品类，接管成功也留下失效日志", async () => {
  const { pool, collector, add, list, start, summaries } = await prepare("cn");
  await add("backup");
  const original = list.getMockImplementation()!;
  list.mockImplementation(async function (this: MarketClient, server, category, id) {
    if (category === "furniture" && this.session[0].value === "primary")
      throw new CollectionError("login");
    return original(server, category, id);
  });
  await collector.runAll(now);
  expect(start).toHaveBeenCalledTimes(2);
  expect(list.mock.calls.map(([, category]) => category)).toEqual([
    "crops",
    "furniture",
    "furniture",
    "clothing",
  ]);
  const [primary, backup] = pool.view().accounts;
  expect(primary.exclusive).toEqual([]);
  expect(primary).toMatchObject({ paused: true, error: "login", assigned: [] });
  expect(backup).toMatchObject({ assigned: ["cn"], lastSuccessAt: now });
  expect(summaries()).toMatchObject([{ succeeded: 3, failed: 0, status: "success" }]);
  expect(console.error).toHaveBeenCalledWith({
    message: "market.account cn paused",
    id: primary.id,
  });
  expect(store.snapshot("cn", "crops")).toBeDefined();
  await pool.change({ action: "delete", id: primary.id });
  expect(store.snapshot("cn", "crops")).toBeDefined();
});

test("单品补采登录失效后接管只预留一次额度，同批合并，不再使用暂停账号", async () => {
  const { pool, add, collector, start, summaries } = await prepare();
  await add("standby");
  await collector.runAll(now);
  const q = refreshQuery();
  start.mockClear().mockRejectedValueOnce(new CollectionError("session"));
  const reserve = vi.spyOn(store, "reserve");
  const refreshes = await Promise.all([collector.refresh(q), collector.refresh(q)]);
  expect(refreshes).toEqual([undefined, undefined]);
  expect(start).toHaveBeenCalledTimes(2);
  expect(reserve).toHaveBeenCalledOnce();
  expect(summaries("market.refresh")).toMatchObject([
    { message: "market.refresh global success", automatic: false },
  ]);
  expect(pool.view().accounts[0].paused).toBe(true);
  expect(store.snapshot("asia", "furniture")?.board.version).toBe(q.version);
  expect(store.db.kv.get("attempts")).toHaveLength(1);
});

test("主账号失效时，同服排队中的其他单品也由备用账号接管，各占一次额度", async () => {
  const { add, collector, start } = await prepare();
  await add("standby");
  await collector.runAll(now);
  const queries = [refreshQuery(), refreshQuery("crops")];
  start.mockClear().mockRejectedValueOnce(new CollectionError("login"));
  const results = await Promise.all(queries.map((q) => collector.refresh(q)));
  expect(results).toEqual([undefined, undefined]);
  expect(start).toHaveBeenCalledTimes(3);
  expect(store.db.kv.get("attempts")).toHaveLength(2);
  for (const q of queries)
    expect(store.snapshot(q.server, q.category)?.board.checkedAt[q.itemId]).toBe(
      new Date(now).toISOString(),
    );
});

test("唯一账号失效后，排队补采返回 503，当前版本的报价仍可读取", async () => {
  const { pool, collector, start } = await prepare();
  await collector.runAll(now);
  const q = refreshQuery();
  const { server } = q;
  const board: BoardStore = {
    catalog,
    supported: () => pool.supported(server),
    canRefresh: () => pool.available(server),
    snapshot: (category) => store.snapshot(server, category),
    candidates: (category, itemId) => store.candidates(server, category, itemId),
    refresh: (query) => collector.refresh(query),
  };
  start.mockClear().mockRejectedValueOnce(new CollectionError("login"));
  const results = await Promise.all([
    serveMarket(refreshQuery("crops"), board),
    serveMarket(q, board),
  ]);
  expect(results.map((r) => r.status)).toEqual([503, 503]);
  expect(start).toHaveBeenCalledOnce();
  const response = await serveMarket({ ...q, kind: "offers", onlyWithCode: false }, board);
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({ version: q.version, offers: [{ price: 12 }] });
});

test("排队的自动补采合并手动刷新后，空闲备用账号接管时仍使用手动额度", async () => {
  const { pool, add, collector, target, start, summaries } = await prepare();
  await add("standby");
  await collector.runAll(now);
  const q = refreshQuery();
  for (let itemId = 1; itemId <= 4; itemId++) store.reserve({ ...q, itemId }, "10", true, now);
  target.mockRejectedValueOnce(new CollectionError("login"));
  start.mockClear();
  const [verify, automatic, manual] = await Promise.all([
    pool.change({ action: "verify", id: pool.view().accounts[0].id }),
    collector.refresh({ ...q, automatic: true }),
    collector.refresh(q),
  ]);
  expect(verify).toEqual({ ok: false, error: "login" });
  expect([automatic, manual]).toEqual([undefined, undefined]);
  expect(start).toHaveBeenCalledOnce();
  expect(store.snapshot(q.server, q.category)?.board.checkedAt[q.itemId]).toBe(
    new Date(now).toISOString(),
  );
  expect(summaries("market.refresh")).toMatchObject([
    { message: "market.refresh global success", automatic: false },
  ]);
});

test("换轮闹钟在旧队列中等待时，备用账号接管同一批次的空菜市", async () => {
  const { add, collector, start, options } = await prepare();
  await add("standby");
  options.mockResolvedValue([]);
  await collector.runAll(now);
  vi.advanceTimersByTime(30_000);
  options.mockResolvedValue([1]);
  start.mockRejectedValueOnce(new CollectionError("login"));
  await Promise.all([collector.refresh(refreshQuery()), collector.retryCrops("asia")]);
  expect(store.snapshot("asia", "crops")?.filterItemIds).toEqual([1]);
  expect(store.dueCrops(now + 90_000)).not.toContain("asia");
});

test("任何上游限流都会停止整个平台的补采和验证，不能切号绕过", async () => {
  const { pool, add, collector, start, target } = await prepare();
  await add("standby");
  await collector.runAll(now);
  const until = now + 2 * marketInterval;
  start.mockClear().mockRejectedValueOnce(new CollectionError("limited", until));
  target.mockClear();
  expect(await collector.refresh(refreshQuery())).toEqual({ reason: "backoff", retryAt: until });
  expect(await collector.refresh(refreshQuery("crops"))).toBe("unavailable");
  expect(await add("third")).toEqual({ ok: false, error: "limited" });
  expect(target).not.toHaveBeenCalled();
  expect(start).toHaveBeenCalledOnce();
  expect(pool.view().backoffUntil).toBe(until);
  expect(pool.view().accounts.every((account) => !account.paused)).toBe(true);
  vi.setSystemTime(until);
  expect(pool.available("asia")).toBe(true);
});

function limited(seconds: number) {
  return new Response(null, { status: 429, headers: { "Retry-After": String(seconds) } });
}

test("等待上游期间区服被重新分配，原账号收到的 429 仍阻止接管且不回写账号和行情", async () => {
  const { pool, add, collector, start, target } = await prepare();
  await add("second");
  await add("third");
  await collector.runAll(now);
  const [primary, second, third] = pool.view().accounts;
  const q = refreshQuery("furniture", "europe");
  const before = store.snapshot(q.server, q.category);
  expect(pool.plan().get(q.server)).toBe(third.id);
  start.mockRestore();
  target.mockRestore();
  const request = vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("意外接管"));
  request.mockImplementationOnce(async () => {
    await pool.change({ action: "edit", id: primary.id, data: { enabled: false } });
    return limited(900);
  });
  const result = await collector.refresh(q);
  expect(pool.plan().get(q.server)).toBe(second.id);
  expect(result).toEqual({ reason: "backoff", retryAt: now + 900_000 });
  expect(request).toHaveBeenCalledOnce();
  expect(store.backoffUntil()).toBe(now + 900_000);
  expect(pool.view().accounts[2].error).toBeUndefined();
  expect(store.snapshot(q.server, q.category)).toEqual(before);
});

test.each([
  [600, 1800],
  [1800, 600],
])(
  "不同账号的 429 先后要求等待 %i 秒、%i 秒，平台和补采响应都采用最晚的期限",
  async (first, last) => {
    const { add, collector, start, target } = await prepare();
    await add("second");
    await collector.runAll(now);
    start.mockRestore();
    target.mockRestore();
    const request = vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("意外重试"));
    request.mockImplementationOnce(async () => {
      // 亚服请求尚在途中，另一账号先收到限流。
      await collector.refresh(refreshQuery("furniture", "tw-hk-mo"));
      return limited(last);
    });
    request.mockResolvedValueOnce(limited(first));
    const result = await collector.refresh(refreshQuery());
    expect(request).toHaveBeenCalledTimes(2);
    expect(result).toEqual({ reason: "backoff", retryAt: now + 1_800_000 });
    expect(store.backoffUntil()).toBe(now + 1_800_000);
  },
);

test("不同账号可并行切服，各自串行并在重启后保留独立会话", async () => {
  const { pool, collector, add, start } = await prepare();
  await add("second");
  const working = new Set<string>();
  let overlapping = false,
    parallel = false;
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  start.mockImplementation(async function (this: MarketClient) {
    const token = this.session[0].value;
    if (working.has(token)) overlapping = true;
    working.add(token);
    if (working.size === 2) {
      parallel = true;
      release();
    }
    await gate;
    this.session[0].value = token + "-updated";
    working.delete(token);
  });
  await collector.runAll(now);
  expect(parallel).toBe(true);
  expect(overlapping).toBe(false);
  expect(start).toHaveBeenCalledTimes(4);
  const reopened = new AccountPool(store, "global", key);
  expect(reopened.view()).toEqual(pool.view());
  const [a, b] = reopened.view().accounts;
  const first = "credentials/global/" + a.id;
  const second = "credentials/global/" + b.id;
  const cipher = store.db.kv.get<ArrayBuffer>(first)!;
  expect((await decryptSession(key, first, cipher))[0].value).toBe("primary-updated-updated");
  expect((await decryptSession(key, second, store.db.kv.get<ArrayBuffer>(second)!))[0].value).toBe(
    "second-updated-updated",
  );
  await expect(decryptSession(key, second, cipher)).rejects.toThrow();
});

test("更换密钥只影响旧 Cookie，仍可读本轮明细，重新录入后可继续累积", async () => {
  const { pool, collector, target } = await prepare("cn");
  await collector.runAll(now);
  const { id } = pool.view().accounts[0];
  const name = "credentials/cn/" + id;
  const cipher = store.db.kv.get<ArrayBuffer>(name)!;
  const q = refreshQuery("furniture", "cn");
  const offers = () => store.candidates(q.server, q.category, q.itemId);
  const before = offers();
  expect(before).toHaveLength(1);

  const nextKey = await sessionKey(btoa("N".repeat(32)));
  const reopened = new AccountPool(store, "cn", nextKey);
  target.mockClear();
  expect(await reopened.change({ action: "verify", id })).toEqual({ ok: false, error: "login" });
  expect(reopened.view().accounts[0]).toMatchObject({ paused: true, error: "login" });
  expect(reopened.supported("cn")).toBe(true);
  expect(reopened.available("cn")).toBe(false);
  expect(store.db.kv.get(name)).toEqual(cipher);
  expect(offers()).toEqual(before);
  expect(target).not.toHaveBeenCalled();

  expect(
    await reopened.change({ action: "edit", id, data: { cookie: "cookie_token=reissued" } }),
  ).toEqual({ ok: true });
  expect(reopened.available("cn")).toBe(true);
  const updated = store.db.kv.get<ArrayBuffer>(name)!;
  expect((await decryptSession(nextKey, name, updated))[0].value).toBe("reissued");
  await expect(decryptSession(key, name, updated)).rejects.toThrow();
  expect(await new Collector(store, reopened, catalog).refresh(q)).toBeUndefined();
  expect(offers()).toHaveLength(4);
  expect(offers()).toEqual(expect.arrayContaining(before));
  expect(JSON.stringify(db.prepare("SELECT data FROM offers").all())).not.toMatch(
    /cookie_token|reissued|primary/,
  );
});

test("调度遇到无法解密的 Cookie 不请求上游，恢复原密钥后可直接验证", async () => {
  const { pool, start, summaries } = await prepare("cn");
  const { id } = pool.view().accounts[0];
  const wrong = new AccountPool(store, "cn", await sessionKey(btoa("N".repeat(32))));
  await new Collector(store, wrong, catalog).runAll(now);
  expect(start).not.toHaveBeenCalled();
  expect(summaries()).toMatchObject([{ status: "paused", assigned: 0 }]);
  expect(pool.available("cn")).toBe(false);
  expect(await pool.change({ action: "verify", id })).toEqual({ ok: true });
  expect(pool.available("cn")).toBe(true);
});

test("演示账号只读，未配置账号时不发起采集", async () => {
  const pool = new AccountPool(store, "cn", key, true);
  expect(await pool.change({ action: "delete", id: "demo" })).toEqual({ ok: false, error: "demo" });
  const { pool: live, collector, start } = await prepare("cn");
  await live.change({ action: "delete", id: live.view().accounts[0].id });
  await collector.runAll(now);
  expect(start).not.toHaveBeenCalled();
  expect(live.available("cn")).toBe(false);
});

test("先采集再复查，复查异常不覆盖有效角色，也不会在下一轮立即重试", async () => {
  const { collector, pool, add, target, start } = await prepare("cn");
  await add("standby");
  const [primary, standby] = pool.view().accounts;
  vi.setSystemTime(now + 86_400_000);
  target.mockClear().mockRejectedValueOnce(new CollectionError("upstream"));
  await collector.runAll(Date.now());
  expect(start.mock.invocationCallOrder[0]).toBeLessThan(target.mock.invocationCallOrder[0]);
  expect(target).toHaveBeenCalledOnce();
  expect(pool.view().accounts[0]).toMatchObject({
    id: primary.id,
    servers: ["cn"],
    paused: false,
    error: "unavailable",
  });
  vi.advanceTimersByTime(marketInterval);
  await pool.recheckRoles(Date.now() + 29_999);
  expect(target).toHaveBeenCalledOnce();
  await pool.recheckRoles(Infinity);
  expect(target).toHaveBeenCalledTimes(2);
  expect(pool.view().accounts[1]).toMatchObject({ id: standby.id, verifiedAt: Date.now() });
  await pool.recheckRoles(Infinity);
  expect(target).toHaveBeenCalledTimes(2);
});

test("多账号同时采集时失效重排，已分配给其他账号的任务也能继续", async () => {
  const { collector, pool, add, start, summaries } = await prepare();
  await add("second");
  await add("third");
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  start.mockImplementation(async function (this: MarketClient) {
    if (this.session[0].value === "primary") {
      release();
      throw new CollectionError("login");
    }
    await gate;
  });
  await collector.runAll(now);
  expect(pool.view().accounts[0].paused).toBe(true);
  expect(summaries()).toMatchObject([{ status: "success", succeeded: 12, failed: 0 }]);
});

test("未知角色业务码不切号、不暂停，下轮继续使用原凭据", async () => {
  const { collector, pool, add, start, target, summaries } = await prepare("cn");
  await add("backup");
  start.mockRestore();
  target.mockRestore();
  const request = vi
    .spyOn(globalThis, "fetch")
    .mockRejectedValue(new Error("意外请求"))
    .mockResolvedValueOnce(Response.json({ retcode: 123456, data: { private: "sensitive" } }));
  await collector.runAll(now);
  expect(request).toHaveBeenCalledOnce();
  expect(summaries()).toMatchObject([{ status: "failed", reason: "upstream" }]);
  expect(pool.view().accounts.map((a) => a.paused)).toEqual([false, false]);
  expect(JSON.stringify(vi.mocked(console.warn).mock.calls)).not.toContain("sensitive");
  const role = { region: "prod_gf_cn", game_biz: "hyg_cn", game_uid: "123" };
  request
    .mockResolvedValueOnce(Response.json({ retcode: 0, data: { list: [role] } }))
    .mockResolvedValueOnce(Response.json({ retcode: 0, data: role }));
  vi.advanceTimersByTime(marketInterval);
  await collector.runAll(Date.now());
  expect(summaries()[1]).toMatchObject({ status: "success", succeeded: 3 });
  expect(pool.view().accounts[0]).toMatchObject({ lastSuccessAt: Date.now(), assigned: ["cn"] });
});

test("已授权区服失去唯一负责人后持续报告部分失败，只有亚服授权时正常", async () => {
  const { collector, pool, add, start, target, summaries } = await prepare();
  const primary = pool.view().accounts[0];
  const available = target.getMockImplementation()!;
  target.mockImplementation(async function (this: MarketClient, server) {
    if (server !== "asia") throw new CollectionError("no_role");
    return available.call(this, server);
  });
  await add("backup");
  start.mockImplementation(async function (this: MarketClient) {
    if (this.session[0].value === "primary") throw new CollectionError("login");
  });
  await collector.runAll(now);
  vi.advanceTimersByTime(marketInterval);
  await collector.runAll(Date.now());
  expect(summaries()[1]).toMatchObject({
    status: "partial",
    reason: "login_expired",
    supported: 4,
    assigned: 1,
    unassigned: ["tw-hk-mo", "europe", "america"],
    succeeded: 3,
    skipped: 9,
  });
  await pool.change({ action: "delete", id: primary.id });
  vi.advanceTimersByTime(marketInterval);
  await collector.runAll(Date.now());
  expect(summaries()[2]).toMatchObject({
    status: "success",
    supported: 1,
    assigned: 1,
    unassigned: [],
    succeeded: 3,
    skipped: 9,
  });
});

test("复查发现角色消失时只记录失去最后一个授权来源的区服", async () => {
  const { pool, add, target } = await prepare();
  await add("backup");
  for (const account of pool.view().accounts) {
    target.mockRejectedValueOnce(new CollectionError("no_role"));
    await pool.change({ action: "verify", id: account.id });
  }
  expect(console.warn).toHaveBeenCalledExactlyOnceWith({
    message: "market.coverage global lost",
    servers: ["asia"],
  });
});
