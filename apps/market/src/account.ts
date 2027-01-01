import { gameServers, serverIds } from "@loomix/schema/game-servers";
import { initialSession, sessionKey, type Account } from "./session.ts";

export type AccountEnv = {
  MARKET_MODE: string;
  MARKET_CN?: string;
  MARKET_GLOBAL?: string;
  MARKET_KEY?: string;
};

export function accountServers(account: Account) {
  return serverIds.filter((server) => gameServers[server].region === account);
}

export function accountCookie(account: Account, raw: string) {
  if (/[^\x20-\x7e]|^\s*(?:Cookie:|\{)/i.test(raw)) throw new Error("请填写单行 Cookie 值");
  const cookies = initialSession(account, raw);
  if (!cookies.some(({ name }) => /^(cookie_token|ltoken)(_v2)?$/.test(name)))
    throw new Error("缺少主账号登录凭据");
  // 同一组凭据的请求头顺序和无关字段变化不应触发重置。
  return cookies
    .map(({ name, value }) => name + "=" + value)
    .sort()
    .join("; ");
}

export async function accountSettings(env: AccountEnv, account: Account) {
  if (env.MARKET_MODE === "demo")
    return {
      account,
      demo: true,
      key: await sessionKey(btoa("0".repeat(32))),
      // 演示 UID 规则变更后重建本地样本，避免热更新时新旧发布者在同一批次重复计数。
      fingerprint: "demo-v2",
      cookie: "",
    };
  if (env.MARKET_MODE !== "live") throw new Error("市集数据来源必须为 demo 或 live");
  const raw = account === "cn" ? env.MARKET_CN : env.MARKET_GLOBAL;
  if (!raw) return;
  if (!env.MARKET_KEY) throw new Error("缺少 MARKET_KEY");
  const cookie = accountCookie(account, raw);
  const key = await sessionKey(env.MARKET_KEY);
  // 只比较维护者提供的初始值。正常的 Set-Cookie 更新不触发会话重置。
  const source = new TextEncoder().encode(JSON.stringify([account, env.MARKET_KEY, cookie]));
  const digest = await crypto.subtle.digest("SHA-256", source);
  const fingerprint = btoa(String.fromCharCode(...new Uint8Array(digest)));
  return { account, demo: false, key, fingerprint, cookie };
}

export type AccountSettings = NonNullable<Awaited<ReturnType<typeof accountSettings>>>;
