import { gameServers } from "@loomix/schema/game-servers";
import { marketCron } from "@loomix/schema/market";
import type { MarketAccount } from "./account-object.ts";
import { platformIds, type AccountChange, type ChangeResult, type Platform } from "./admin.ts";
import { marketQuery, problem } from "@loomix/schema/market/request";

export type MarketEnv = {
  ACCOUNTS: Pick<DurableObjectNamespace<MarketAccount>, "getByName">;
};

function pool(env: MarketEnv, platform: Platform) {
  return env.ACCOUNTS.getByName("pool-" + platform);
}

export function listAccounts(env: MarketEnv) {
  return Promise.all(platformIds.map((platform) => pool(env, platform).list(platform)));
}

export async function changeAccount(env: MarketEnv, change: AccountChange): Promise<ChangeResult> {
  const platform =
    change.action === "add"
      ? change.data.platform
      : platformIds.find((p) => change.id.startsWith(p + "-"));
  if (!platform) return { ok: false, error: "invalid" };
  return pool(env, platform).change(platform, change);
}

export async function collectMarket(event: ScheduledController, env: MarketEnv) {
  if (event.cron !== marketCron) throw new Error("市集定时任务配置不一致");
  const results = await Promise.allSettled(
    platformIds.map((platform) => pool(env, platform).update(platform, event.scheduledTime)),
  );
  if (results.some((result) => result.status === "rejected")) throw new Error("市集采集任务未完成");
}

export async function fetchMarket(request: Request, env: MarketEnv) {
  const q = marketQuery(request);
  if (q instanceof Response) return q;
  try {
    return await pool(env, gameServers[q.server].region).fetch(request);
  } catch {
    return problem("unavailable");
  }
}
