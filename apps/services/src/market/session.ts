import { parseCookie, parseSetCookie } from "cookie-es";
import type { Platform } from "./admin.ts";

export const platforms = {
  cn: {
    domain: "mihoyo.com",
    api: "api-takumi.mihoyo.com",
    roles: "api-takumi.mihoyo.com",
    biz: "hyg_cn",
  },
  global: {
    domain: "hoyoverse.com",
    api: "sg-act-public-api.hoyoverse.com",
    roles: "api-account-os.hoyoverse.com",
    biz: "hyg_global",
  },
} as const;
type SessionCookie = {
  name: string;
  value: string;
  domain: string;
  hostOnly: boolean;
  path: string;
  until: number | null;
};
export type Session = SessionCookie[];
const allowed = new Set([
  "account_id",
  "account_id_v2",
  "account_mid_v2",
  "cookie_token",
  "cookie_token_v2",
  "ltoken",
  "ltoken_v2",
  "ltuid",
  "ltuid_v2",
  "ltmid_v2",
  "e_hyg_token",
]);

export function initialSession(platform: Platform, raw: string): Session {
  const cookies = parseCookie(raw, {
    filter: (name) => allowed.has(name),
    decode: (value) => value,
  });
  const { domain } = platforms[platform];
  return Object.entries(cookies).flatMap(([name, value]) =>
    value && !/[;\r\n]/.test(value)
      ? [
          {
            name,
            value,
            domain,
            hostOnly: false,
            path: "/",
            until: null,
          },
        ]
      : [],
  );
}

export function sessionHeader(session: Session, url: URL, now: number) {
  if (url.protocol !== "https:") return "";
  return session
    .filter(
      (c) =>
        (c.until === null || c.until > now) &&
        (c.name !== "e_hyg_token" ||
          url.hostname === platforms.cn.api ||
          url.hostname === platforms.global.api) &&
        (url.hostname === c.domain || (!c.hostOnly && url.hostname.endsWith("." + c.domain))) &&
        (url.pathname === c.path ||
          url.pathname.startsWith(c.path.endsWith("/") ? c.path : c.path + "/")),
    )
    .sort((a, b) => b.path.length - a.path.length)
    .map((c) => c.name + "=" + c.value)
    .join("; ");
}
export function updateSession(
  platform: Platform,
  session: Session,
  url: URL,
  headers: Headers,
  now: number,
) {
  const { domain: root, api, roles } = platforms[platform];
  if (url.protocol !== "https:" || (url.hostname !== api && url.hostname !== roles)) return;
  for (let i = session.length - 1; i >= 0; i--) {
    const { until } = session[i];
    if (until !== null && until <= now) session.splice(i, 1);
  }
  for (const line of headers.getSetCookie()) {
    const c = parseSetCookie(line, { decode: false });
    if (!c || !allowed.has(c.name) || /[;\r\n]/.test(c.value)) continue;
    const domain: string = c.domain?.toLowerCase().replace(/^\./, "") || url.hostname;
    if (domain !== root && domain !== url.hostname) continue;
    const path = c.path?.startsWith("/")
      ? c.path
      : url.pathname.slice(0, url.pathname.lastIndexOf("/")) || "/";
    const until = c.maxAge !== undefined ? now + c.maxAge * 1000 : (c.expires?.getTime() ?? null);
    // 初始 Cookie 请求头没有作用域。活动换角时不得再发送上个角色的同名会话。
    for (let i = session.length - 1; i >= 0; i--) {
      const old = session[i];
      if (
        old.name === c.name &&
        old.path === path &&
        (old.domain === domain || c.name === "e_hyg_token")
      )
        session.splice(i, 1);
    }
    if (c.value && (until === null || until > now))
      session.push({ name: c.name, value: c.value, domain, path, until, hostOnly: !c.domain });
  }
}

export async function sessionKey(encoded: string) {
  const bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
  if (bytes.length !== 32) throw new Error("无效的 Cookie 加密密钥");
  return crypto.subtle.importKey("raw", bytes, "AES-GCM", false, ["encrypt", "decrypt"]);
}
const utf8 = new TextEncoder();
export async function encryptSession(key: CryptoKey, name: string, session: Session) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: utf8.encode(name) },
    key,
    utf8.encode(JSON.stringify(session)),
  );
  const result = new Uint8Array(12 + cipher.byteLength);
  result.set(iv);
  result.set(new Uint8Array(cipher), 12);
  return result.buffer;
}
export async function decryptSession(key: CryptoKey, name: string, data: ArrayBuffer) {
  const result = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: data.slice(0, 12), additionalData: utf8.encode(name) },
    key,
    data.slice(12),
  );
  return JSON.parse(new TextDecoder().decode(result)) as Session;
}
