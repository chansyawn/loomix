import { generateKeyPair, exportJWK, SignJWT } from "jose";
import { afterEach, expect, test, vi } from "vite-plus/test";
import type { MarketAccount } from "../market/account-object.ts";
import { fetchAdmin } from "./index.ts";
import { fetchLocalAdmin } from "./local.ts";

const origin = "https://admin.loomix.fun";
const team = "test.cloudflareaccess.com";
const audience = "admin-app";
const issuer = "https://" + team;
const accounts = "/api/market/accounts";
const id = "cn-" + crypto.randomUUID();
const keys = await generateKeyPair("RS256");

function environment() {
  const pool = {
    list: vi.fn<MarketAccount["list"]>(async (platform) => ({
      platform,
      demo: false,
      accounts: [],
    })),
    change: vi.fn<MarketAccount["change"]>().mockResolvedValue({ ok: true }),
  };
  const assets = vi.fn(async (request: Request) => new Response(new URL(request.url).pathname));
  return {
    pool,
    ACCOUNTS: { getByName: vi.fn().mockReturnValue(pool) },
    ASSETS: { fetch: assets },
    ADMIN_ORIGIN: origin,
    ACCESS_TEAM_DOMAIN: team,
    ACCESS_AUD: audience,
  };
}
async function assertion(claims: Record<string, unknown> = {}, key = keys.privateKey) {
  return new SignJWT({
    email: "admin@example.org",
    sub: "admin",
    iss: issuer,
    aud: [audience],
    exp: Math.floor(Date.now() / 1000) + 600,
    ...claims,
  })
    .setProtectedHeader({ alg: "RS256", kid: "test" })
    .sign(key);
}

afterEach(() => vi.unstubAllGlobals());

test("管理页面、静态文件和 API 都必须通过签名、团队、应用和有效期验证", async () => {
  const env = environment();
  const jwk = { ...(await exportJWK(keys.publicKey)), kid: "test" };
  const certificates = vi.fn(async () => Response.json({ keys: [jwk] }));
  vi.stubGlobal("fetch", certificates);
  const get = (path: string, token = "", host = origin) =>
    fetchAdmin(
      new Request(host + path, {
        headers: {
          "Cf-Access-Jwt-Assertion": token,
          "Cf-Access-Authenticated-User-Email": "test@example.org",
        },
      }),
      env,
    );
  for (const path of ["/", "/market", "/assets/app.js", "/api/me", accounts])
    expect((await get(path)).status).toBe(401);
  expect(certificates).not.toHaveBeenCalled();
  const valid = await assertion();
  expect((await get(accounts, valid, "http://localhost:3251")).status).toBe(403);
  const stagingOrigin = "https://admin.staging.loomix.fun";
  expect((await get(accounts, valid, stagingOrigin)).status).toBe(403);
  const staging = { ...env, ADMIN_ORIGIN: stagingOrigin, ACCESS_AUD: "staging-app" };
  const stagingRequest = (token: string) =>
    new Request(stagingOrigin + "/api/me", {
      headers: { "Cf-Access-Jwt-Assertion": token },
    });
  expect((await fetchAdmin(stagingRequest(valid), staging)).status).toBe(401);
  const stagingToken = await assertion({ aud: [staging.ACCESS_AUD] });
  expect((await fetchAdmin(stagingRequest(stagingToken), staging)).status).toBe(200);
  expect((await get(accounts, stagingToken)).status).toBe(401);
  for (const token of [
    await assertion({ aud: ["other"] }),
    await assertion({ iss: "https://other.cloudflareaccess.com" }),
    await assertion({ exp: 1 }),
    await assertion({ exp: undefined }),
    await assertion({ email: undefined }),
    await assertion({ nbf: Math.floor(Date.now() / 1000) + 120 }),
    await assertion({}, (await generateKeyPair("RS256")).privateKey),
  ]) {
    expect((await get(accounts, token)).status).toBe(401);
  }
  expect(env.ACCOUNTS.getByName).not.toHaveBeenCalled();
  expect(env.ASSETS.fetch).not.toHaveBeenCalled();
  const result = await get("/api/me", valid);
  expect(await result.json()).toEqual({ email: "admin@example.org" });
  expect(result.headers.get("Cache-Control")).toBe("no-store");
  expect(result.headers.get("Content-Security-Policy")).toContain("frame-ancestors 'none'");
  expect(await (await get("/market", valid)).text()).toBe("/index.html");
  expect((await get("/api/market/v1/cn/crops", valid)).status).toBe(404);
  expect(await (await get(accounts, valid)).json()).toEqual([
    { platform: "cn", demo: false, accounts: [] },
    { platform: "global", demo: false, accounts: [] },
  ]);
  expect(env.ACCOUNTS.getByName.mock.calls).toEqual([["pool-cn"], ["pool-global"]]);
  expect(certificates).toHaveBeenCalledWith(issuer + "/cdn-cgi/access/certs", expect.anything());
  expect(certificates).toHaveBeenCalledOnce();
});

test("缺失或错误的 Access 配置关闭管理入口，本地入口仅限回环地址和开发端口", async () => {
  const env = environment();
  const request = new Request(origin + "/api/me");
  for (const config of [
    { ADMIN_ORIGIN: "" },
    { ACCESS_TEAM_DOMAIN: "" },
    { ACCESS_TEAM_DOMAIN: "bad.example.org" },
    { ACCESS_AUD: "" },
  ])
    expect((await fetchAdmin(request, { ...env, ...config })).status).toBe(503);
  expect((await fetchLocalAdmin(request, env)).status).toBe(403);
  expect((await fetchLocalAdmin(new Request("http://localhost:3250/api/me"), env)).status).toBe(
    403,
  );
  expect(
    await (await fetchLocalAdmin(new Request("http://localhost:3251/api/me"), env)).json(),
  ).toEqual({ email: null });
});

test("管理写入要求同源，只接收受限的请求体和操作，按平台访问账号池且不回显凭据和异常", async () => {
  const env = environment();
  const host = "http://localhost:3251";
  function send(
    method: string,
    suffix: string,
    data?: unknown,
    source = host,
    type = "application/json",
  ) {
    return fetchLocalAdmin(
      new Request(host + accounts + suffix, {
        method,
        headers: { Origin: source, "Content-Type": type },
        body: JSON.stringify(data),
      }),
      env,
    );
  }
  const input = { label: " 测试 ", platform: "cn", cookie: "test-credential" };
  expect((await send("POST", "", input, "https://loomix.fun")).status).toBe(403);
  expect((await send("DELETE", "/" + id, undefined, "")).status).toBe(403);
  expect((await send("POST", "", input, host, "text/plain")).status).toBe(400);
  for (const data of [
    { ...input, extra: true },
    { ...input, label: " " },
    { ...input, platform: "asia" },
    { ...input, cookie: "x".repeat(33000) },
  ])
    expect((await send("POST", "", data)).status).toBe(400);
  expect((await send("PATCH", "/" + id, {})).status).toBe(400);
  expect((await send("DELETE", "/other")).status).toBe(400);
  expect(env.pool.change).not.toHaveBeenCalled();
  expect(await (await send("POST", "", input)).json()).toEqual({ ok: true });
  expect(env.pool.change).toHaveBeenLastCalledWith("cn", {
    action: "add",
    data: { ...input, label: "测试" },
  });
  await send("PATCH", "/" + id, { enabled: false });
  expect(env.pool.change).toHaveBeenLastCalledWith("cn", {
    action: "edit",
    id,
    data: { enabled: false },
  });
  await send("POST", "/" + id + "/verify");
  expect(env.pool.change).toHaveBeenLastCalledWith("cn", { action: "verify", id });
  await send("DELETE", "/" + id);
  expect(env.pool.change).toHaveBeenLastCalledWith("cn", { action: "delete", id });
  const overseas = "global-" + crypto.randomUUID();
  await send("POST", "/" + overseas + "/verify");
  expect(env.ACCOUNTS.getByName).toHaveBeenLastCalledWith("pool-global");
  expect(env.pool.change).toHaveBeenLastCalledWith("global", { action: "verify", id: overseas });
  env.pool.change.mockRejectedValueOnce(new Error(input.cookie));
  expect(await (await send("POST", "", input)).json()).toEqual({ error: "unavailable" });
});
