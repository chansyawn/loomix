import { DurableObject } from "cloudflare:workers";
import { z } from "zod";
import { gameServers, serverIds, type GameServer } from "@loomix/schema/game-servers";
import { marketCategories, marketCron, marketInterval } from "@loomix/schema/market";
import generated from "../.wrangler/catalog.market.json";
import { marketCatalog } from "./catalog.ts";
import { MarketClient } from "./client.ts";
import { Collector } from "./collector.ts";
import { demoCollection } from "./demo.ts";
import { marketQuery, problem } from "./request.ts";
import { serveMarket } from "./serve.ts";
import { initialSession, sessionKey, type Account } from "./session.ts";
import { MarketStorage } from "./storage.ts";

type Env = {
  ACCOUNTS: DurableObjectNamespace<MarketAccount>;
  MARKET_CN?: string;
  MARKET_GLOBAL?: string;
  MARKET_KEY?: string;
  MARKET_MODE?: string;
};
const servers = z.array(z.enum(serverIds));
const permission = z.union([z.boolean(), servers]).default(false);
const configSchema = z.strictObject({
  servers: servers.optional(),
  revision: z.string().min(1),
  cookie: z.string().min(1),
  contacts: permission,
  lookup: permission,
});
const catalog = marketCatalog(generated);

function settings(env: Env, account: Account) {
  const secret = account === "cn" ? env.MARKET_CN : env.MARKET_GLOBAL;
  if (env.MARKET_MODE === "demo")
    return { revision: "demo", contacts: true, lookup: true, cookie: "", servers: undefined };
  if (!secret || !env.MARKET_KEY) return;
  try {
    return configSchema.parse(JSON.parse(secret));
  } catch {
    // JSON 和校验错误都可能包含原始凭据，不能被运行时日志记录。
    throw new Error("市集账号配置无效");
  }
}
function access(config: z.output<typeof configSchema> | undefined, server: GameServer) {
  if (!config || (config.servers && !config.servers.includes(server))) return;
  const allowed = (grant: boolean | GameServer[]) =>
    typeof grant === "boolean" ? grant : grant.includes(server);
  const contacts = allowed(config.contacts);
  return { contacts, lookup: contacts && allowed(config.lookup) };
}
function keyFor(env: Env) {
  if (env.MARKET_MODE === "demo") return sessionKey(btoa("0".repeat(32)));
  return sessionKey(env.MARKET_KEY!);
}

export class MarketAccount extends DurableObject<Env> {
  private store: MarketStorage;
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
    const cfg = settings(this.env, account);
    if (!cfg) return;
    const store = this.store;
    const run = store.start(Math.floor(scheduled / marketInterval), cfg.revision, Date.now());
    if (!run) return;
    try {
      const key = await keyFor(this.env);
      if (this.env.MARKET_MODE === "demo") {
        for (const server of serverIds.filter((id) => gameServers[id].region === account)) {
          for (const category of marketCategories)
            await store.save(run, server, demoCollection(server, category, Date.now()), key);
        }
        return;
      }
      const session =
        (await store.session(key, cfg.revision)) ?? initialSession(account, cfg.cookie);
      const client = new MarketClient(account, session, () => store.active(run));
      try {
        await new Collector(store, run, client, catalog, key, (server) =>
          access(cfg, server),
        ).runAll();
      } finally {
        await store.saveSession(run, key, cfg.revision, session);
      }
    } finally {
      store.finish(run);
      await this.scheduleCleanup();
    }
  }

  async fetch(request: Request) {
    const q = marketQuery(request);
    if (q instanceof Response) return q;
    const server = q.server;
    const account = gameServers[server].region;
    const cfg = settings(this.env, account);
    const store = this.store;
    const permissions = access(cfg, server);
    const enabled = !!cfg && !!permissions && cfg.revision === store.db.kv.get<string>("revision");
    const live =
      enabled &&
      !store.db.kv.get<boolean>("paused") &&
      (store.db.kv.get<number>("backoff") ?? 0) <= Date.now();
    const response = await serveMarket(q, {
      supported: !!permissions && !(enabled && store.db.kv.get<boolean>("missing/" + server)),
      contacts: !!permissions?.contacts && live,
      lookup: !!permissions?.lookup && live,
      catalog,
      snapshot: (c) =>
        enabled && cfg?.revision === store.db.kv.get<string>("revision")
          ? store.snapshot(server, c)
          : undefined,
      categories: () => (enabled ? store.categories(server) : null),
      candidates: async (c, version) =>
        store.candidates(server, c, version, await keyFor(this.env)),
      enqueue: (query, batch, expires) => store.enqueue(query, batch, expires),
    });
    if (this.env.MARKET_MODE === "demo") response.headers.set("X-Loomix-Sample", "demo");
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
