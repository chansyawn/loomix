import type { GameServer } from "@loomix/schema/game-servers";
import {
  marketCategories,
  marketInterval,
  needsMarketCheck,
  type MarketCategory,
  type MarketProblem,
} from "@loomix/schema/market";
import { accountServers, type AccountSettings } from "./account.ts";
import type { MarketCatalog } from "./catalog.ts";
import { CollectionError, failure, type Failure, MarketClient } from "./client.ts";
import { demoCollection, demoItem } from "./demo.ts";
import type { RefreshQuery } from "./request.ts";
import { initialSession } from "./session.ts";
import {
  checkListScope,
  collect,
  type Collection,
  type OfferChanges,
  type Snapshot,
  type SourceList,
} from "./snapshot.ts";
import type { MarketStorage } from "./storage.ts";
import type { AccountTasks } from "./tasks.ts";

const stops = new Set(["session", "login", "limited", "cancelled"]);

type Progress = { succeeded: number; failed: number; reason?: Failure };

export class Collector {
  private readonly store: MarketStorage;
  private readonly settings: AccountSettings;
  private readonly catalog: MarketCatalog;
  private readonly tasks: AccountTasks;

  constructor(
    store: MarketStorage,
    settings: AccountSettings,
    catalog: MarketCatalog,
    tasks: AccountTasks,
  ) {
    this.store = store;
    this.settings = settings;
    this.catalog = catalog;
    this.tasks = tasks;
  }

  // 每次取得账号使用权后再读取会话，避免覆盖另一个请求刚收到的 Set-Cookie。
  private async withRole<T>(
    server: GameServer,
    active: () => boolean,
    read: (client: MarketClient) => Promise<T>,
    deadline?: number,
  ) {
    const { account, key, cookie, fingerprint } = this.settings;
    const session = (await this.store.session(key, fingerprint)) ?? initialSession(account, cookie);
    const client = new MarketClient(account, session, active, { deadline });
    try {
      await client.start(server);
      if (!active()) throw new CollectionError("cancelled");
      this.store.db.kv.delete("missing/" + server);
      return await read(client);
    } catch (err) {
      if (active()) {
        const { reason, retryAt } = failure(err);
        if (reason === "login" || reason === "session") {
          this.store.db.kv.put("paused", true);
          console.error("市集账号需要重新登录", { account });
        }
        if (reason === "no_role") this.store.db.kv.put("missing/" + server, true);
        if (reason === "limited") this.store.db.kv.put("backoff", retryAt);
      }
      throw err;
    } finally {
      await this.store.saveSession(key, fingerprint, session, active);
    }
  }

  async runAll(scheduled: number) {
    const { account, fingerprint } = this.settings;
    const started = Date.now();
    const run = this.store.start(Math.floor(scheduled / marketInterval), fingerprint, started);
    if (!run) return;
    const servers = accountServers(account);
    // 下一轮从本轮末服开始，有机会复用已选择的角色。
    const offset = -(run.slot % servers.length);
    const order = servers.slice(offset).concat(servers.slice(0, offset));
    const active = () => this.store.active(run);
    const progress: Progress = { succeeded: 0, failed: 0 };
    try {
      if (!this.store.canRefresh()) return;
      for (const [i, server] of order.entries()) {
        const before = progress.succeeded + progress.failed;
        try {
          await this.tasks.scheduled(async () => {
            if (!active() || !this.store.canRefresh()) throw new CollectionError("cancelled");
            if (this.settings.demo) return this.sampleServer(active, server, progress);
            await this.withRole(
              server,
              active,
              (client) => this.sampleServer(active, server, progress, client),
              run.until,
            );
          });
        } catch (err) {
          if (!this.store.active(run)) return;
          const { reason } = failure(err);
          progress.reason = reason;
          const completed = progress.succeeded + progress.failed - before;
          const stop = stops.has(reason);
          for (const target of stop ? order.slice(i) : [server]) {
            const pending = marketCategories.slice(target === server ? completed : 0);
            if (target === server) progress.failed += pending.length;
            for (const category of pending) this.fail(target, category, reason);
          }
          if (stop) break;
        }
      }
    } finally {
      if (!active()) progress.reason = "cancelled";
      this.store.finish(run);
      this.logCollection(scheduled, started, servers.length, progress);
    }
  }

  private logCollection(scheduled: number, started: number, servers: number, progress: Progress) {
    const { account } = this.settings;
    const blocked = this.store.blockedStatus();
    const { succeeded, failed } = progress;
    const status = blocked ?? (!succeeded ? "failed" : progress.reason ? "partial" : "success");
    const reason =
      blocked === "paused" ? "login_expired" : blocked === "backoff" ? "limited" : progress.reason;
    // message 供 Cloudflare SQL API 匹配，独立字段供 Workers Logs 筛选。
    console.log({
      message: `market.collection ${account} ${status}`,
      event: "market.collection",
      account,
      status,
      reason,
      scheduledAt: new Date(scheduled).toISOString(),
      durationMs: Date.now() - started,
      servers,
      succeeded,
      failed,
      skipped: servers * marketCategories.length - succeeded - failed,
    });
  }

  async retryCrops(server: GameServer) {
    await this.tasks.scheduled(async () => {
      if (!this.store.matches(this.settings.fingerprint)) return;
      const retry = this.store.takeCropRetry(server, Date.now());
      if (!retry) return;
      const deadline = Math.min(retry.until, Date.now() + 30_000);
      const active = () => this.store.matches(this.settings.fingerprint) && Date.now() < deadline;
      if (!active()) return;
      try {
        await this.withRole(
          server,
          active,
          async (client) => {
            await this.collectCategory(active, server, "crops", client);
          },
          deadline,
        );
      } catch (error) {
        if (active()) this.fail(server, "crops", failure(error).reason);
      }
    });
  }

  private fail(server: GameServer, category: MarketCategory, reason: string) {
    const count = this.store.delay(server, category);
    if (
      count === 2 ||
      (count === 1 && ["format", "wrong_role", "limited", "no_role"].includes(reason))
    )
      console.error("市集采集异常", { server, category, reason, count });
  }

  private async auxiliary<T>(task: () => Promise<T>) {
    try {
      return await task();
    } catch (e) {
      if (stops.has(failure(e).reason)) throw e;
      return null;
    }
  }

  private async sample(
    active: () => boolean,
    client: MarketClient,
    server: GameServer,
    category: MarketCategory,
  ): Promise<Collection> {
    let ids: number[] | null = null;
    const dict = category === "crops" ? this.store.dictionary(server, category) : undefined;
    if (category === "crops") {
      ids = dict?.ids ?? (await this.auxiliary(() => client.options(server, category)));
      if (!ids?.length || ids.length > 12 || ids.some((id) => !this.catalog.crops.has(id)))
        ids = null;
    }
    const lists: SourceList[] = [];
    const updatedAt = Date.now();
    for (const id of ids ?? [0]) {
      const list = await client.list(server, category, id);
      if (dict && String(list.cur_batch_id) !== dict.batch) {
        // 官方提前换批，旧作物字典也已失效。重新获取字典后再采一遍。
        if (!active()) throw new CollectionError("cancelled");
        checkListScope(server, category, list, Date.now());
        this.store.discardBatch(server, category, dict.batch);
        return this.sample(active, client, server, category);
      }
      lists.push(list);
    }
    return collect(server, category, lists, this.catalog, updatedAt, ids);
  }

  private async collectCategory(
    active: () => boolean,
    server: GameServer,
    category: MarketCategory,
    client?: MarketClient,
  ) {
    const result = client
      ? await this.sample(active, client, server, category)
      : demoCollection(server, category, Date.now());
    if (!(await this.store.save(active, server, result, this.settings.key))) return false;
    const { batchId, board, filterItemIds } = result.snapshot;
    if (filterItemIds)
      this.store.setDictionary(server, category, {
        ids: filterItemIds,
        batch: batchId,
        until: Date.parse(board.endsAt),
      });
    console.log("市集更新", {
      server,
      category,
      updatedAt: board.updatedAt,
      unmapped: result.unmapped,
      ...result.sample,
    });
    return true;
  }

  private async sampleServer(
    active: () => boolean,
    server: GameServer,
    progress: Progress,
    client?: MarketClient,
  ) {
    for (const category of marketCategories) {
      try {
        if (await this.collectCategory(active, server, category, client)) progress.succeeded++;
        else {
          // 写入时批次可能刚过期，不能因此取消其他品类的采集。
          progress.failed++;
          progress.reason ??= "cancelled";
        }
      } catch (err) {
        const { reason } = failure(err);
        if (stops.has(reason) || !active()) throw err;
        progress.failed++;
        progress.reason ??= reason;
        this.fail(server, category, reason);
      }
    }
    if (client && !this.store.categories(server)) {
      const categories = await this.auxiliary(() => client.categories(server));
      if (categories && active()) this.store.setCategories(server, categories);
    }
  }

  refresh(q: RefreshQuery) {
    // 排队、角色核对和多个商品查询共用时限，给加密写入和网关返回留出时间。
    const deadline = Date.now() + 30_000;
    return this.tasks.refresh(q, (automatic) => this.refreshItem(q, automatic, deadline));
  }

  private async refreshItem(
    q: RefreshQuery,
    automatic: boolean,
    deadline: number,
  ): Promise<MarketProblem | undefined> {
    const { server, category, itemId } = q;
    const { fingerprint, key, demo } = this.settings;
    const snapshot = this.store.snapshot(server, category);
    if (!snapshot || snapshot.board.version !== q.version) return "refresh_required";
    const endsAt = Date.parse(snapshot.board.endsAt);
    const active = () =>
      this.store.matches(fingerprint) &&
      this.store.snapshot(server, category)?.board.version === q.version &&
      endsAt > Date.now();
    if (!active()) return "refresh_required";
    if (this.store.db.kv.get("missing/" + server)) return "disabled";
    if (!this.store.canRefresh()) return "unavailable";
    const hasQuote = snapshot.board.items.some((item) => item.itemId === itemId);
    if (
      automatic &&
      !needsMarketCheck(
        category === "crops" ? "crops" : "shop",
        hasQuote,
        snapshot.board.checkedAt[itemId],
        Date.now(),
      )
    )
      return;
    const attempt = this.store.reserve(q, snapshot.batchId, automatic, Date.now());
    if (attempt === "limited") return "rate_limited";
    if (attempt === "reuse") return;
    try {
      const changes = demo
        ? demoItem(q, this.catalog)
        : await this.withRole(
            server,
            active,
            (client) => this.itemRows(q, snapshot, client),
            Math.min(deadline, endsAt),
          );
      if (!active() || !(await this.store.mergeItem(q, changes, key, attempt)))
        return "refresh_required";
      console.log("市集补采", {
        server,
        category,
        itemId,
        automatic,
        included: changes.candidates.length,
      });
      return;
    } catch (error) {
      const { reason } = failure(error);
      if (!active() || reason === "cancelled") return "refresh_required";
      console.error("市集补采异常", { server, category, itemId, reason });
      return reason === "limited" ? "rate_limited" : "unavailable";
    }
  }

  private async itemRows(
    q: RefreshQuery,
    snapshot: Snapshot,
    client: MarketClient,
  ): Promise<OfferChanges> {
    const { server, category, itemId } = q;
    let ids = [itemId];
    if (category !== "crops") {
      const name = this.catalog.names[itemId];
      const goods = this.catalog.byItem.get(itemId);
      if (!name || !goods) throw new CollectionError("format");
      const available = await client.options(server, category, name);
      if (!available) throw new CollectionError("format");
      ids = goods.goodsIds.filter((id) => available.includes(id));
      if (!ids.length) return { candidates: [], invalidated: [] };
    }
    const lists: SourceList[] = [];
    for (const id of ids) {
      const list = await client.list(server, category, id);
      if (String(list.cur_batch_id) !== snapshot.batchId) {
        checkListScope(server, category, list, Date.now());
        if (this.store.snapshot(server, category)?.board.version === q.version)
          this.store.discardBatch(server, category, snapshot.batchId);
        throw new CollectionError("cancelled");
      }
      if (Number(list.cur_refresh_end_time) * 1000 !== Date.parse(snapshot.board.endsAt))
        throw new CollectionError("cancelled");
      lists.push(list);
    }
    const { candidates, invalidated } = collect(server, category, lists, this.catalog, Date.now());
    if (candidates.some((c) => c.itemId !== itemId)) throw new CollectionError("format");
    return { candidates, invalidated: invalidated.filter((row) => row.itemId === itemId) };
  }
}
