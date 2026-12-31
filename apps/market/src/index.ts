import { DurableObject } from "cloudflare:workers";
import { gameServers } from "@loomix/schema/game-servers";
import { marketCron } from "@loomix/schema/market";
import generated from "../generated/catalog.market.json";
import { accountSettings, type AccountEnv } from "./account.ts";
import { marketCatalog } from "./catalog.ts";
import { Collector } from "./collector.ts";
import { marketQuery, problem } from "./request.ts";
import { serveMarket } from "./serve.ts";
import type { Account } from "./session.ts";
import { MarketStorage } from "./storage.ts";
import { AccountTasks } from "./tasks.ts";

type Env = AccountEnv & { ACCOUNTS: DurableObjectNamespace<MarketAccount> };
const catalog = marketCatalog(generated);

export class MarketAccount extends DurableObject<Env> {
  private readonly store: MarketStorage;
  private readonly tasks = new AccountTasks();
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.store = new MarketStorage(ctx.storage);
  }
  async alarm() {
    this.store.expire(Date.now());
    await this.scheduleCleanup();
  }
  private async scheduleCleanup() {
    const [result] = this.ctx.storage.sql
      .exec<{ due: number | null }>(
        "SELECT min(deadline) AS due FROM snapshots WHERE contacts IS NOT NULL",
      )
      .toArray();
    if (result.due) await this.ctx.storage.setAlarm(result.due);
  }

  async update(account: Account, scheduled: number) {
    const cfg = await accountSettings(this.env, account);
    if (!cfg) {
      if (this.store.db.kv.get("fingerprint") || this.store.db.kv.get("revision"))
        this.store.reset();
      return;
    }
    try {
      await new Collector(this.store, cfg, catalog, this.tasks).runAll(scheduled);
    } finally {
      await this.scheduleCleanup();
    }
  }

  async fetch(request: Request) {
    const q = marketQuery(request);
    if (q instanceof Response) return q;
    const { server } = q;
    const cfg = await accountSettings(this.env, gameServers[server].region);
    const store = this.store;
    const enabled = () => !!cfg && store.matches(cfg.fingerprint);
    const response = await serveMarket(q, {
      supported: !!cfg && !(enabled() && store.db.kv.get<boolean>("missing/" + server)),
      available: () =>
        enabled() && store.available() && !store.db.kv.get<boolean>("missing/" + server),
      catalog,
      snapshot: (c) => (enabled() ? store.snapshot(server, c) : undefined),
      categories: () => (enabled() ? store.categories(server) : null),
      candidates: (c, version) => store.candidates(server, c, version, cfg!.key),
      refresh: (query) => new Collector(store, cfg!, catalog, this.tasks).refresh(query),
    });
    if (cfg?.demo) response.headers.set("X-Loomix-Sample", "demo");
    return response;
  }
}

export default {
  async scheduled(event, env) {
    if (event.cron !== marketCron) return;
    const results = await Promise.allSettled(
      (["cn", "global"] as const).map((account) =>
        env.ACCOUNTS.getByName(account).update(account, event.scheduledTime),
      ),
    );
    if (results.some((result) => result.status === "rejected"))
      throw new Error("市集采集任务未完成");
  },
  async fetch(request, env) {
    const q = marketQuery(request);
    if (q instanceof Response) return q;
    try {
      return await env.ACCOUNTS.getByName(gameServers[q.server].region).fetch(request);
    } catch {
      return problem("unavailable");
    }
  },
} satisfies ExportedHandler<Env>;
