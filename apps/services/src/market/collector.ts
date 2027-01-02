import type { RefreshResult } from "./tasks.ts";
import type { GameServer } from "@loomix/schema/game-servers";
import {
  marketCategories,
  marketInterval,
  needsMarketCheck,
  refreshBudget,
  type MarketCategory,
} from "@loomix/schema/market";
import type { AccountPool } from "./account-pool.ts";
import type { MarketCatalog } from "@loomix/schema/market/catalog";
import { CollectionError, failure, type Failure, MarketClient } from "./client.ts";
import { demoCollection, demoItem } from "./demo.ts";
import type { RefreshQuery } from "@loomix/schema/market/request";
import {
  checkListScope,
  collect,
  type Collection,
  type OfferChanges,
  type Snapshot,
  type SourceList,
} from "./snapshot.ts";
import type { MarketStorage } from "./storage.ts";

const stops = new Set(["no_role", "session", "login", "limited", "cancelled"]);

type Progress = { succeeded: number; failed: number; reason?: Failure };

export class Collector {
  private readonly store: MarketStorage;
  private readonly pool: AccountPool;
  private readonly catalog: MarketCatalog;

  constructor(store: MarketStorage, pool: AccountPool, catalog: MarketCatalog) {
    this.store = store;
    this.pool = pool;
    this.catalog = catalog;
  }

  async runAll(scheduled: number) {
    if (!this.pool.configured()) return;
    const started = Date.now();
    const run = this.store.start(Math.floor(scheduled / marketInterval), started);
    if (!run) return;
    const active = () => this.store.active(run);
    const progress: Progress = { succeeded: 0, failed: 0 };
    try {
      if (!this.store.canRefresh()) return;
      const plan = this.pool.plan();
      // 每条队列只排一服，给等待中的单品请求留下切入点。
      const groups = new Map<string, GameServer[]>();
      for (const server of this.pool.servers) {
        const id = plan.get(server);
        if (id) groups.set(id, [...(groups.get(id) ?? []), server]);
      }
      const rounds = await Promise.allSettled(
        [...groups.values()].map(async (servers) => {
          const offset = -(run.slot % servers.length);
          for (const server of servers.slice(offset).concat(servers.slice(0, offset))) {
            if (!active() || !this.store.canRefresh()) break;
            if (!this.pool.available(server)) continue;
            const result = await this.collectServer(server, active, run.until);
            progress.failed += result.failed;
            progress.succeeded += result.succeeded;
            progress.reason ??= result.reason;
          }
        }),
      );
      if (rounds.some((r) => r.status === "rejected")) throw new Error("账号调度异常");
      await this.pool.recheckRoles(run.until);
    } finally {
      if (!active()) progress.reason = "cancelled";
      this.store.finish(run);
      this.logCollection(scheduled, started, progress);
    }
  }

  private async collectServer(server: GameServer, running: () => boolean, deadline: number) {
    const progress: Progress = { succeeded: 0, failed: 0 };
    try {
      await this.pool.route(server, (accountId, queue) =>
        queue.scheduled(async () => {
          const active = () => running() && this.pool.current(accountId, server);
          if (!active()) throw new CollectionError("cancelled");
          if (this.pool.demo) return this.sampleServer(active, server, progress);
          await this.pool.withRole(accountId, server, active, deadline, (client) =>
            this.sampleServer(active, server, progress, client),
          );
        }),
      );
    } catch (error) {
      const { reason } = failure(error);
      progress.reason = reason;
      if (running()) {
        for (const category of marketCategories.slice(progress.succeeded + progress.failed)) {
          this.fail(server, category, reason);
          progress.failed++;
        }
      }
    }
    return progress;
  }
  private logCollection(scheduled: number, started: number, progress: Progress) {
    const { platform } = this.pool;
    const servers = this.pool.servers.length;
    const coverage = this.pool.coverage();
    const { succeeded, failed } = progress;
    const backoff = !this.store.canRefresh();
    const missing = coverage.unassigned.length > 0;
    const reason = backoff ? "limited" : missing ? "login_expired" : progress.reason;
    let status = reason ? "partial" : "success";
    if (backoff) status = "backoff";
    else if (missing && !coverage.assigned) status = "paused";
    else if (!succeeded) status = "failed";
    // message 供 Cloudflare SQL API 匹配，独立字段供 Workers Logs 筛选。
    console.log({
      message: `market.collection ${platform} ${status}`,
      event: "market.collection",
      platform,
      status,
      reason,
      scheduledAt: new Date(scheduled).toISOString(),
      durationMs: Date.now() - started,
      servers,
      ...coverage,
      succeeded,
      failed,
      skipped: servers * marketCategories.length - succeeded - failed,
    });
  }

  async retryCrops(server: GameServer) {
    const retry = this.store.takeCropRetry(server, Date.now());
    if (!retry || !this.pool.available(server)) return;
    const deadline = Math.min(retry.until, Date.now() + refreshBudget);
    const current = () => {
      if (Date.now() >= deadline) return;
      const snapshot = this.store.snapshot(server, "crops");
      return snapshot?.batchId === retry.batch ? snapshot : undefined;
    };
    try {
      await this.pool.route(server, (accountId, queue) =>
        queue.scheduled(async () => {
          const snapshot = current();
          if (!snapshot || snapshot.filterItemIds?.length || snapshot.board.items.length) return;
          const active = () => this.pool.current(accountId, server) && !!current();
          await this.pool.withRole(accountId, server, active, deadline, (client) =>
            this.collectCategory(active, server, "crops", client),
          );
        }),
      );
    } catch (error) {
      if (current()) this.fail(server, "crops", failure(error).reason);
    }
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
    if (!(await this.store.save(active, server, result))) {
      if (!active()) throw new CollectionError("cancelled");
      return false;
    }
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
    const before = progress.succeeded;
    // 接管中断任务时，已完成的品类无需重复抓取。
    for (const category of marketCategories.slice(progress.succeeded + progress.failed)) {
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
    return progress.succeeded > before;
  }

  async refresh(q: RefreshQuery): Promise<RefreshResult> {
    const { server, category, itemId } = q;
    const started = Date.now();
    const deadline = started + refreshBudget;
    if (!this.pool.supported(server)) return "disabled";
    if (!this.pool.available(server)) return "unavailable";
    // 接管时复用已预留的同一笔补采额度，不因换号重启冷却或增加预算。
    let reservation: ReturnType<MarketStorage["reserve"]> | undefined;
    const reserve = (batch: string, automatic: boolean) =>
      (reservation ??= this.store.reserve(q, batch, automatic, Date.now()));
    let waitMs = 0;
    let ranAutomatically: boolean | undefined;
    let issue: Failure | undefined;
    let result: RefreshResult;
    try {
      result = await this.pool.route(server, (accountId, queue) => {
        const queued = Date.now();
        return queue.refresh(
          // 等待时可能已有手动刷新合入，接管不能把它降回自动补采。
          { ...q, automatic: ranAutomatically ?? q.automatic },
          (automatic) => {
            ranAutomatically = automatic;
            waitMs += Date.now() - queued;
            return this.refreshItem(q, accountId, automatic, deadline, reserve);
          },
          deadline,
        );
      });
    } catch (error) {
      const { reason } = failure(error);
      issue = reason;
      // 其他账号可能已经收到更长的限流，所有在途请求遵循同一平台期限。
      const retryAt = this.store.backoffUntil();
      if (retryAt) result = { reason: "backoff", retryAt };
      else if (reason === "cancelled") {
        // 唯一负责人失效时保留仍有效的汇总，避免客户端把停采当作换版。
        const current = this.store.snapshot(server, category)?.board.version === q.version;
        result = current && !this.pool.available(server) ? "unavailable" : "refresh_required";
      } else result = "unavailable";
    }
    const outcome = typeof reservation === "string" ? reservation : "success";
    const reason =
      typeof result === "object"
        ? result.reason
        : (issue ?? result ?? (reservation ? outcome : "reuse"));
    // 同一单品的并发等待者共享首个任务的结果，仅实际执行或被队列拒绝时记一次。
    if (ranAutomatically === undefined && reason !== "queue_full" && reason !== "queue_timeout")
      return result;
    console.log({
      message: `market.refresh ${this.pool.platform} ${reason}`,
      event: "market.refresh",
      platform: this.pool.platform,
      reason,
      server,
      category,
      itemId,
      automatic: ranAutomatically ?? q.automatic,
      waitMs: reason === "queue_timeout" ? Date.now() - started : waitMs,
      durationMs: Date.now() - started,
    });
    return result;
  }

  private async refreshItem(
    q: RefreshQuery,
    accountId: string,
    automatic: boolean,
    deadline: number,
    reserve: (batch: string, automatic: boolean) => ReturnType<MarketStorage["reserve"]>,
  ): Promise<RefreshResult> {
    const { server, category, itemId } = q;
    const snapshot = this.store.snapshot(server, category);
    if (!snapshot || snapshot.board.version !== q.version) return "refresh_required";
    // 等待账号队列时负责人可能已变。交回路由接管，复用原截止时间和额度。
    if (!this.pool.current(accountId, server)) throw new CollectionError("cancelled");
    const endsAt = Date.parse(snapshot.board.endsAt);
    const active = () =>
      this.pool.current(accountId, server) &&
      this.store.snapshot(server, category)?.board.version === q.version &&
      endsAt > Date.now();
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
    const attempt = reserve(snapshot.batchId, automatic);
    if (typeof attempt === "string") return;
    if ("reason" in attempt) return attempt;
    const save = (changes: OfferChanges) =>
      Date.now() < deadline &&
      this.pool.current(accountId, server) &&
      this.store.mergeItem(q, changes, attempt);
    const saved = this.pool.demo
      ? save(demoItem(q, this.catalog))
      : await this.pool.withRole(
          accountId,
          server,
          active,
          Math.min(deadline, endsAt),
          async (client) => save(await this.itemRows(q, snapshot, client)),
        );
    if (!saved) {
      if (!this.pool.current(accountId, server)) throw new CollectionError("cancelled");
      return "refresh_required";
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
