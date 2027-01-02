import { gameServers, serverIds, type GameServer } from "@loomix/schema/game-servers";
import type { Platform, AccountView } from "./admin.ts";
import { initialSession, sessionKey } from "./session.ts";

export type AccountEnv = {
  MARKET_MODE: string;
  MARKET_COOKIE_KEY?: string;
};

export function accountServers(platform: Platform) {
  return serverIds.filter((server) => gameServers[server].region === platform);
}

export function accountSession(platform: Platform, raw: string) {
  if (/[^\x20-\x7e]|^\s*(?:Cookie:|\{)/i.test(raw)) throw new Error("请填写单行 Cookie 值");
  const cookies = initialSession(platform, raw);
  if (!cookies.some(({ name }) => /^(cookie_token|ltoken)(_v2)?$/.test(name)))
    throw new Error("缺少主账号登录凭据");
  return cookies;
}

export async function marketCookieKey(env: AccountEnv) {
  if (env.MARKET_MODE === "demo") return sessionKey(btoa("0".repeat(32)));
  if (env.MARKET_MODE !== "live" || !env.MARKET_COOKIE_KEY)
    throw new Error("缺少市集运行模式或 Cookie 加密密钥");
  return sessionKey(env.MARKET_COOKIE_KEY);
}

// 先分配可选账号少的区服，再按负载和添加顺序选主账号。相同角色集合总是得到相同结果。
export function assignments(
  accounts: Pick<AccountView, "id" | "servers" | "enabled" | "paused">[],
  servers: GameServer[],
) {
  const eligible = servers
    .map((server) => ({
      server,
      candidates: accounts.filter((a) => a.enabled && !a.paused && a.servers.includes(server)),
    }))
    .sort((a, b) => a.candidates.length - b.candidates.length);
  const load = new Map<string, number>();
  const result = new Map<GameServer, string>();
  for (const { server, candidates } of eligible) {
    if (!candidates.length) continue;
    const owner = candidates.reduce((first, next) =>
      (load.get(next.id) ?? 0) < (load.get(first.id) ?? 0) ? next : first,
    );
    load.set(owner.id, (load.get(owner.id) ?? 0) + 1);
    result.set(server, owner.id);
  }
  return result;
}

export function uncovered(
  servers: GameServer[],
  accounts: Pick<AccountView, "id" | "enabled" | "servers">[],
  exclude?: string,
) {
  return servers.filter(
    (server) => !accounts.some((a) => a.id !== exclude && a.enabled && a.servers.includes(server)),
  );
}
