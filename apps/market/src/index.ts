import { DurableObject, WorkerEntrypoint } from "cloudflare:workers";
import { gameServers } from "@loomix/schema/game-servers";
import { marketCron } from "@loomix/schema/market";
import generated from "../generated/catalog.market.json";
import { marketKey, type AccountEnv } from "./account.ts";
import { AccountPool } from "./account-pool.ts";
import {
  platformIds,
  type AccountChange,
  type Platform,
  type MarketManagement,
  type ChangeResult,
} from "./admin.ts";
import { marketCatalog } from "./catalog.ts";
import { Collector } from "./collector.ts";
import { marketQuery, problem } from "./request.ts";
import { serveMarket } from "./serve.ts";
import { MarketStorage } from "./storage.ts";

type Env = AccountEnv & { ACCOUNTS: DurableObjectNamespace<MarketAccount> };
const catalog = marketCatalog(generated);
const accountPool = (env: Env, platform: Platform) => env.ACCOUNTS.getByName("pool-" + platform);

export class MarketAccount extends DurableObject<Env> {
  private readonly store: MarketStorage;
  private pool?: Promise<AccountPool>;
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.store = new MarketStorage(ctx.storage);
  }
  private accounts(platform: Platform) {
    this.pool ??= marketKey(this.env).then(
      (key) => new AccountPool(this.store, platform, key, this.env.MARKET_MODE === "demo"),
    );
    return this.pool;
  }
  async list(platform: Platform) {
    return (await this.accounts(platform)).view();
  }
  async change(platform: Platform, change: AccountChange) {
    const pool = await this.accounts(platform);
    const result = await pool.change(change);
    if (result.ok && change.action === "add") this.ctx.waitUntil(this.update(platform, Date.now()));
    return result;
  }
  async alarm() {
    this.store.expire(Date.now());
    try {
      for (const server of this.store.dueCrops(Date.now())) {
        const pool = await this.accounts(gameServers[server].region);
        await new Collector(this.store, pool, catalog).retryCrops(server);
      }
    } finally {
      await this.store.scheduleAlarm();
    }
  }
  async update(platform: Platform, scheduled: number) {
    try {
      await new Collector(this.store, await this.accounts(platform), catalog).runAll(scheduled);
    } finally {
      await this.store.scheduleAlarm();
    }
  }
  async fetch(request: Request) {
    const q = marketQuery(request);
    if (q instanceof Response) return q;
    const { server } = q;
    const pool = await this.accounts(gameServers[server].region);
    const store = this.store;
    const response = await serveMarket(q, {
      supported: () => pool.supported(server),
      canRefresh: () => pool.available(server),
      catalog,
      snapshot: (c) => store.snapshot(server, c),
      categories: () => store.categories(server),
      candidates: (c, version, itemId) => store.candidates(server, c, version, pool.key, itemId),
      refresh: (query) => new Collector(store, pool, catalog).refresh(query),
    });
    if (pool.demo) response.headers.set("X-Loomix-Sample", "demo");
    return response;
  }
}

// 只有管理后台绑定这个具名 RPC 入口。默认入口不接受管理请求。
export class MarketAdmin extends WorkerEntrypoint<Env> implements MarketManagement {
  async list() {
    return Promise.all(
      platformIds.map((platform) => accountPool(this.env, platform).list(platform)),
    );
  }
  async change(change: AccountChange): Promise<ChangeResult> {
    const platform =
      change.action === "add"
        ? change.data.platform
        : platformIds.find((p) => change.id.startsWith(p + "-"));
    if (!platform) return { ok: false, error: "invalid" };
    return accountPool(this.env, platform).change(platform, change);
  }
}

export default {
  async scheduled(event, env) {
    if (event.cron !== marketCron) return;
    const results = await Promise.allSettled(
      platformIds.map((platform) =>
        accountPool(env, platform).update(platform, event.scheduledTime),
      ),
    );
    if (results.some((result) => result.status === "rejected"))
      throw new Error("市集采集任务未完成");
  },
  async fetch(request, env) {
    const q = marketQuery(request);
    if (q instanceof Response) return q;
    try {
      return await accountPool(env, gameServers[q.server].region).fetch(request);
    } catch {
      return problem("unavailable");
    }
  },
} satisfies ExportedHandler<Env>;
