import { gameServers, serverIds, type GameServer } from "@loomix/schema/game-servers";
import { marketCategories, type MarketCategory, type ShopCategory } from "@loomix/schema/market";
import type { MarketCatalog } from "./catalog.ts";
import { CollectionError, failure, type MarketClient } from "./client.ts";
import { collect, type Collection, type SourceList } from "./snapshot.ts";
import type { MarketStorage } from "./storage.ts";

type Run = NonNullable<ReturnType<MarketStorage["start"]>>;
type Access = { contacts: boolean; lookup: boolean };
type Batch = { lists: SourceList[]; result: Collection };
const stops = new Set(["session", "login", "limited", "cancelled"]);

export class Collector {
  private remaining = 3;
  private readonly store: MarketStorage;
  private readonly run: Run;
  private readonly client: MarketClient;
  private readonly catalog: MarketCatalog;
  private readonly key: CryptoKey;
  private readonly access: (server: GameServer) => Access | undefined;

  constructor(
    store: MarketStorage,
    run: Run,
    client: MarketClient,
    catalog: MarketCatalog,
    key: CryptoKey,
    access: (server: GameServer) => Access | undefined,
  ) {
    this.store = store;
    this.run = run;
    this.client = client;
    this.catalog = catalog;
    this.key = key;
    this.access = access;
  }

  async runAll() {
    const servers = serverIds.filter(
      (s) => gameServers[s].region === this.client.account && this.access(s),
    );
    if (!servers.length) return;
    // 每轮把上一轮的末服移至首位，轮换补查优先级，同时让已选角色有机会直接复用。
    const offset = -(this.run.slot % servers.length);
    const order = servers.slice(offset).concat(servers.slice(0, offset));
    for (const [i, server] of order.entries()) {
      if (!this.store.active(this.run)) return;
      const complete = new Set<MarketCategory>();
      try {
        await this.client.start(server);
        if (!this.store.active(this.run)) return;
        this.store.db.kv.delete("missing/" + server);
        await this.refresh(server, this.access(server)!, complete);
      } catch (err) {
        if (!this.store.active(this.run)) return;
        const { reason, retryAt } = failure(err);
        const stop = stops.has(reason);
        if (reason === "login" || reason === "session") {
          this.store.db.kv.put("paused", true);
          console.error("市集账号需要重新登录", { account: this.client.account });
        }
        if (reason === "no_role") this.store.db.kv.put("missing/" + server, true);
        if (reason === "limited") this.store.db.kv.put("backoff", retryAt);
        for (const target of stop ? order.slice(i) : [server]) {
          for (const category of marketCategories) {
            if (target !== server || !complete.has(category)) this.fail(target, category, reason);
          }
        }
        if (stop) break;
      }
    }
  }
  private fail(server: GameServer, category: MarketCategory, reason: string) {
    if (!this.store.active(this.run)) return;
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
    server: GameServer,
    category: MarketCategory,
    contacts: boolean,
  ): Promise<Batch> {
    let ids: number[] | null = null;
    const dict = category === "crops" ? this.store.dictionary(server, category) : undefined;
    if (category === "crops") {
      ids = dict?.ids ?? (await this.auxiliary(() => this.client.options(server, category)));
      if (!ids?.length || ids.length > 12 || ids.some((id) => !this.catalog.crops.has(id)))
        ids = null;
    }
    const lists: SourceList[] = [];
    const asOf = Date.now();
    for (const id of ids ?? [0]) {
      const list = await this.client.list(server, category, id);
      if (dict && String(list.cur_batch_id) !== dict.batch) {
        if (this.store.active(this.run)) this.store.clearDictionary(server, category);
        throw new CollectionError("format");
      }
      lists.push(list);
    }
    const result = collect(server, category, lists, this.catalog, asOf, contacts, ids);
    return { lists, result };
  }

  private async refresh(server: GameServer, access: Access, complete: Set<MarketCategory>) {
    const batches = new Map<MarketCategory, Batch>();
    try {
      for (const category of marketCategories) {
        try {
          batches.set(category, await this.sample(server, category, access.contacts));
        } catch (err) {
          const { reason } = failure(err);
          if (stops.has(reason)) throw err;
          this.fail(server, category, reason);
          complete.add(category);
        }
      }
      // 三类常规请求都成功后再补查。可选请求异常时仍提交本轮通过校验的基础样本。
      if (access.lookup && batches.size === marketCategories.length) {
        for (const category of ["furniture", "clothing"] as const) {
          if (this.remaining < 2) break;
          await this.supplement(server, category, batches.get(category)!);
        }
      }
    } finally {
      for (const [category, { result }] of batches) {
        if (!(await this.store.save(this.run, server, result, this.key))) continue;
        complete.add(category);
        const { board, filterItemIds } = result.snapshot;
        if (filterItemIds)
          this.store.setDictionary(server, category, {
            ids: filterItemIds,
            batch: board.batchId!,
            until: Date.parse(board.refreshEndAt!),
          });
        console.log("市集更新", {
          server,
          category,
          asOf: board.asOf,
          unmapped: result.unmapped,
          ...board.sample,
        });
      }
    }
    if (!this.store.categories(server)) {
      const categories = await this.auxiliary(() => this.client.categories(server));
      if (categories && this.store.active(this.run)) this.store.setCategories(server, categories);
    }
  }

  private async supplement(server: GameServer, category: ShopCategory, batch: Batch) {
    const { board } = batch.result.snapshot;
    const until = Date.parse(board.refreshEndAt!);
    const jobs = this.store
      .pending()
      .filter(
        (q) =>
          q.server === server && q.category === category && q.batch === board.batchId && !q.done,
      );
    for (const job of jobs) {
      if (this.remaining < 2 || until < Date.now() + 30_000 || !this.store.active(this.run)) return;
      const name = this.catalog.names[job.itemId];
      if (!name || job.expires <= Date.now()) continue;
      // 账号的三次附加请求也包含字典请求。只查候选名称并核对 ID，绝不遍历整份字典。
      this.remaining--;
      const available = await this.auxiliary(() => this.client.options(server, category, name));
      if (!available) continue;
      const goods = this.catalog.byItem.get(job.itemId)?.goodsIds ?? [];
      const ids = goods.filter((id) => available.includes(id));
      let tried = 0,
        hits = 0;
      for (const id of ids) {
        if (!this.remaining || job.expires <= Date.now() || until < Date.now() + 30_000) break;
        this.remaining--;
        tried++;
        const extra = await this.auxiliary(() => this.client.list(server, category, id));
        if (!extra) continue;
        try {
          const merged = [...batch.lists, extra];
          const result = collect(
            server,
            category,
            merged,
            this.catalog,
            Date.parse(board.asOf!),
            true,
          );
          hits += result.candidates.length - batch.result.candidates.length;
          batch.result = result;
          batch.lists = merged;
        } catch {
          console.warn("忽略无效的市集补查样本", { server, category });
        }
      }
      if (!this.store.active(this.run)) return;
      if (tried || !ids.length) this.store.complete(job);
      console.log("市集补查", { server, category, tried, hits });
    }
  }
}
