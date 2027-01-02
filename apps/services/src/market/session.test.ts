import { expect, test } from "vite-plus/test";
import {
  decryptSession,
  encryptSession,
  initialSession,
  platforms,
  sessionHeader,
  sessionKey,
  updateSession,
} from "./session.ts";

const api = new URL("https://" + platforms.global.api + "/event/feed");
const roles = new URL("https://" + platforms.global.roles + "/binding/api");
const now = Date.UTC(2026, 11, 30);
test("只接受当前平台允许的 Cookie，活动会话不会发给国际服角色站", () => {
  const session = initialSession(
    "global",
    "cookie_token_v2=fake%20value; analytics=skip; e_hyg_token=initial",
  );
  expect(sessionHeader(session, api, now)).toBe(
    "cookie_token_v2=fake%20value; e_hyg_token=initial",
  );
  expect(sessionHeader(session, roles, now)).toBe("cookie_token_v2=fake%20value");
  expect(sessionHeader(session, new URL("https://" + platforms.cn.api), now)).toBe("");
  expect(sessionHeader(session, new URL("http://" + platforms.global.api), now)).toBe("");
  expect(sessionHeader(session, new URL("https://fakehoyoverse.com"), now)).toBe("");
  const headers = new Headers();
  headers.append("Set-Cookie", "e_hyg_token=changed; Domain=.hoyoverse.com; Path=/; Max-Age=2");
  headers.append("Set-Cookie", "ltoken=restricted; Path=/event; Secure");
  headers.append("Set-Cookie", "cookie_token_v2=wrong; Domain=.mihoyo.com; Path=/");
  updateSession("global", session, api, headers, now);
  expect(sessionHeader(session, api, now)).toBe(
    "ltoken=restricted; cookie_token_v2=fake%20value; e_hyg_token=changed",
  );
  expect(sessionHeader(session, new URL("/events", api), now + 2000)).toBe(
    "cookie_token_v2=fake%20value",
  );
  updateSession(
    "global",
    session,
    api,
    new Headers({ "Set-Cookie": "e_hyg_token=removed; Path=/; Max-Age=0" }),
    now + 1000,
  );
  expect(sessionHeader(session, api, now + 1000)).not.toContain("e_hyg");
});
test("Cookie 密文绑定平台和账号，使用错误密钥或密文受损时拒绝读取", async () => {
  const key = await sessionKey(btoa("x".repeat(32)));
  const session = initialSession("cn", "cookie_token=example-token");
  const name = "credentials/cn/1";
  const first = await encryptSession(key, name, session);
  expect(new TextDecoder().decode(first)).not.toContain("example-token");
  expect(new Uint8Array(first)).not.toEqual(
    new Uint8Array(await encryptSession(key, name, session)),
  );
  expect(await decryptSession(key, name, first)).toEqual(session);
  await expect(decryptSession(key, "credentials/cn/2", first)).rejects.toThrow();
  await expect(decryptSession(key, "credentials/global/1", first)).rejects.toThrow();
  const other = await sessionKey(btoa("y".repeat(32)));
  await expect(decryptSession(other, name, first)).rejects.toThrow();
  await expect(decryptSession(key, name, first.slice(0, -1))).rejects.toThrow();
  await expect(sessionKey(btoa("short"))).rejects.toThrow();
});
