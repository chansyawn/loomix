import { DurableObject } from "cloudflare:workers";
import { gameServers } from "@loomix/schema/game-servers";
import generated from "../../generated/catalog.market.json";
import { marketCookieKey, type AccountEnv } from "./account.ts";
import { AccountPool } from "./account-pool.ts";
import type { AccountChange, Platform } from "./admin.ts";
import { marketCatalog } from "@loomix/schema/market/catalog";
import { Collector } from "./collector.ts";
import { marketQuery } from "@loomix/schema/market/request";
import { serveMarket } from "./serve.ts";
import { MarketStorage } from "./storage.ts";

const catalog = marketCatalog(generated);

export class MarketAccount extends DurableObject<AccountEnv> {
  private readonly store: MarketStorage;
  private pool?: Promise<AccountPool>;
  constructor(ctx: DurableObjectState, env: AccountEnv) {
    super(ctx, env);
    this.store = new MarketStorage(ctx.storage);
  }
  private accounts(platform: Platform) {
    this.pool ??= marketCookieKey(this.env).then(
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
      cropRetryAt: () => store.cropRetryAt(server),
      candidates: (c, itemId) => store.candidates(server, c, itemId),
      refresh: (query) => new Collector(store, pool, catalog).refresh(query),
    });
    if (pool.demo) response.headers.set("X-Loomix-Sample", "demo");
    return response;
  }
}
