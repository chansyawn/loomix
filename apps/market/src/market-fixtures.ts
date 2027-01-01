import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { afterEach, beforeEach, expect, vi } from "vite-plus/test";
import { marketCatalog } from "./catalog.ts";
import { MarketClient } from "./client.ts";
import { AccountPool } from "./account-pool.ts";
import type { RefreshQuery } from "./request.ts";
import { Collector } from "./collector.ts";
import { sessionKey } from "./session.ts";
import { regions, type SourceList } from "./snapshot.ts";
import { MarketStorage } from "./storage.ts";

export const now = Date.UTC(2026, 11, 30, 15, 10);
export const key = await sessionKey(btoa("K".repeat(32)));
export let db: DatabaseSync;
export let store: MarketStorage;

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
    transactionSync: <T>(fn: () => T) => {
      const previous = new Map(state);
      db.exec("BEGIN");
      try {
        const result = fn();
        db.exec("COMMIT");
        return result;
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

export const catalog = marketCatalog({
  crops: [1],
  goods: [
    [101, 9, "furniture"],
    [102, 9, "furniture"],
    [103, 9, "furniture"],
    [104, 10, "clothing"],
  ],
  names: { 9: "桌子", 10: "服饰" },
});
export async function prepare(account: "cn" | "global" = "global") {
  const client = MarketClient.prototype;
  const pool = new AccountPool(store, account, key);
  const collector = new Collector(store, pool, catalog);
  const target = vi.spyOn(client, "target").mockImplementation(async function (
    this: MarketClient,
    server,
  ) {
    return {
      region: regions[server],
      game_biz: "test",
      game_uid: server + "-" + this.session[0]?.value,
    };
  });
  const add = (label: string) =>
    pool.change({
      action: "add",
      data: { platform: account, label, cookie: "cookie_token=" + label },
    });
  expect(await add("primary")).toEqual({ ok: true });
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
  return { collector, pool, add, target, start, options, list, summaries };
}
export function refreshQuery(category: RefreshQuery["category"] = "furniture"): RefreshQuery {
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
