import type { GameServer } from "@loomix/schema/game-servers";
import {
  marketCategories,
  marketInterval,
  type MarketCategory,
  type MarketProblem,
} from "@loomix/schema/market";
import { accountServers, type AccountSettings } from "./account.ts";
import type { MarketCatalog } from "./catalog.ts";
import { CollectionError, failure, MarketClient } from "./client.ts";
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
import type { MarketStorage, Run } from "./storage.ts";
import type { AccountTasks } from "./tasks.ts";

const stops = new Set(["session", "login", "limited", "cancelled"]);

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
    const run = this.store.start(Math.floor(scheduled / marketInterval), fingerprint, Date.now());
    if (!run) return;
    const servers = accountServers(account);
    // 下一轮从本轮末服开始，有机会复用已选择的角色。
    const offset = -(run.slot % servers.length);
    const order = servers.slice(offset).concat(servers.slice(0, offset));
    try {
      for (const [i, server] of order.entries()) {
        const complete = new Set<MarketCategory>();
        try {
          await this.tasks.scheduled(async () => {
            if (!this.store.active(run) || !this.store.canRefresh())
              throw new CollectionError("cancelled");
            if (this.settings.demo) return this.sampleServer(run, server, complete);
            await this.withRole(
              server,
              () => this.store.active(run),
              (client) => this.sampleServer(run, server, complete, client),
            );
          });
        } catch (err) {
          if (!this.store.active(run)) return;
          const { reason } = failure(err);
          const stop = stops.has(reason);
          for (const target of stop ? order.slice(i) : [server]) {
            for (const category of marketCategories)
              if (target !== server || !complete.has(category)) this.fail(target, category, reason);
          }
          if (stop) break;
        }
      }
    } finally {
      this.store.finish(run);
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
    run: Run,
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
        if (!this.store.active(run)) throw new CollectionError("cancelled");
        checkListScope(server, category, list, Date.now());
        this.store.discardBatch(server, category, dict.batch);
        return this.sample(run, client, server, category);
      }
      lists.push(list);
    }
    return collect(server, category, lists, this.catalog, updatedAt, ids);
  }

  private async sampleServer(
    run: Run,
    server: GameServer,
    complete: Set<MarketCategory>,
    client?: MarketClient,
  ) {
    for (const category of marketCategories) {
      try {
        const result = client
          ? await this.sample(run, client, server, category)
          : demoCollection(server, category, Date.now());
        if (!(await this.store.save(run, server, result, this.settings.key))) continue;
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
      } catch (err) {
        const { reason } = failure(err);
        if (stops.has(reason) || !this.store.active(run)) throw err;
        this.fail(server, category, reason);
      }
      complete.add(category);
    }
    if (client && !this.store.categories(server)) {
      const categories = await this.auxiliary(() => client.categories(server));
      if (categories && this.store.active(run)) this.store.setCategories(server, categories);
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
    if (automatic && snapshot.board.items.some((item) => item.itemId === itemId)) return;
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
