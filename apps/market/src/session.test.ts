import { expect, test } from "vite-plus/test";
import {
  decrypt,
  encrypt,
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
test("会话和短期候选独立加密，错版本、错区服及密文受损时均拒绝读取", async () => {
  const key = await sessionKey(btoa("x".repeat(32)));
  const payload = [{ nickname: "Example", uid: "example-user" }];
  const first = await encrypt(key, "cn/1", payload);
  expect(new TextDecoder().decode(first)).not.toContain("example-user");
  expect(new Uint8Array(first)).not.toEqual(new Uint8Array(await encrypt(key, "cn/1", payload)));
  expect(await decrypt(key, "cn/1", first)).toEqual(payload);
  await expect(decrypt(key, "cn/2", first)).rejects.toThrow();
  await expect(decrypt(key, "asia/1", first)).rejects.toThrow();
  await expect(decrypt(key, "cn/1", first.slice(0, -1))).rejects.toThrow();
  await expect(sessionKey(btoa("short"))).rejects.toThrow();
});
