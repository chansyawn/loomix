import { expect, test, vi } from "vite-plus/test";
import { marketGateway, type MarketBindings } from "./gateway";

const origin = "https://loomix.fun";
function api(path: string, init?: RequestInit, base = origin) {
  return new Request(base + "/api/market/v1/" + path, init);
}
function service() {
  const fetch = vi.fn(async (request: Request) =>
    Response.json(
      { path: new URL(request.url).pathname },
      { headers: { "Cache-Control": "public, max-age=45, must-revalidate" } },
    ),
  );
  const allow = vi.fn(async (_input: { key: string }) => ({ success: true }));
  const demand = vi.fn(async (_input: { key: string }) => ({ success: true }));
  const env: MarketBindings = {
    MARKET: { fetch },
    MARKET_READ_LIMIT: { limit: allow },
    MARKET_LOOKUP_LIMIT: { limit: demand },
  };
  return { fetch, allow, demand, env };
}
const lookup = "america/furniture/9/lookup?version=v";
const offers = "asia/crops/1/offers?version=v";
test("按白名单构造内部请求，浏览器标识、Cookie 与认证头不进入市集服务", async () => {
  const { env, fetch, allow, demand } = service();
  const response = await marketGateway(
    api(offers, {
      headers: {
        Cookie: "example=private",
        Authorization: "Bearer dummy",
        "CF-Connecting-IP": "192.0.2.9",
        "X-Other": "private",
      },
    }),
    env,
    undefined,
  );
  expect(response.status).toBe(200);
  expect(allow).toHaveBeenCalledWith({ key: "192.0.2.9" });
  expect(demand).not.toHaveBeenCalled();
  const internal = fetch.mock.calls[0][0];
  expect(internal.url).toBe("https://market.internal/api/market/v1/" + offers);
  expect([...internal.headers.keys()]).toEqual([]);
  expect(internal.body).toBeNull();
  expect((await marketGateway(api("asia/crops?url=other"), env, undefined)).status).toBe(400);
  expect(fetch).toHaveBeenCalledTimes(1);
});
test("登记仅接受同源无正文 POST，明细和补查分别限流，绑定缺失时拒绝", async () => {
  const { env, fetch, allow, demand } = service();
  for (const headers of [
    new Headers(),
    new Headers({ Origin: "https://example.com" }),
    new Headers({ Origin: origin, "Sec-Fetch-Site": "cross-site" }),
  ]) {
    expect(
      (await marketGateway(api(lookup, { method: "POST", headers }), env, undefined)).status,
    ).toBe(403);
  }
  expect(demand).not.toHaveBeenCalled();
  demand.mockResolvedValue({ success: false });
  const response = await marketGateway(
    api(lookup, { method: "POST", headers: { Origin: origin } }),
    env,
    undefined,
  );
  expect(response.status).toBe(429);
  expect(response.headers.get("Retry-After")).toBe("60");
  expect(allow).not.toHaveBeenCalled();
  expect((await marketGateway(api(offers), { MARKET: env.MARKET }, undefined)).status).toBe(403);
  expect(fetch).not.toHaveBeenCalled();
  expect((await marketGateway(api("cn/shop"), {}, undefined)).status).toBe(503);
  fetch.mockRejectedValueOnce(new Error("sensitive upstream failure"));
  const bad = await marketGateway(api("cn/crops"), env, undefined);
  expect(await bad.json()).toEqual({ code: "unavailable" });
  expect(bad.headers.get("Cache-Control")).toBe("private, no-store");
});
test("PR 与本地演示不访问生产绑定，五服示例不混用", async () => {
  const { env, fetch } = service();
  const preview = await marketGateway(
    api("asia/crops", undefined, "https://pr-123.preview.loomix.fun"),
    env,
    undefined,
  );
  const local = await marketGateway(api("europe/crops"), env, "demo");
  expect(preview.headers.get("X-Loomix-Sample")).toBe("demo");
  expect(await preview.json()).toMatchObject({ server: "asia" });
  expect(await local.json()).toMatchObject({ server: "europe" });
  expect(fetch).not.toHaveBeenCalled();
});
test("本地联调使用固定回环地址，不转发访客请求头，也不跟随重定向", async () => {
  const { env, fetch: binding } = service();
  const local = vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(Response.json({ state: "queued" }, { status: 202 }))
    .mockResolvedValueOnce(Response.redirect("https://example.com", 307));
  try {
    const response = await marketGateway(
      api(lookup, { method: "POST", headers: { Origin: origin, Authorization: "Bearer example" } }),
      env,
      "worker",
    );
    expect(response.status).toBe(202);
    const [url, init] = local.mock.calls[0];
    expect(url).toBe("http://127.0.0.1:8787/api/market/v1/" + lookup);
    expect(init).toMatchObject({ method: "POST", redirect: "manual" });
    expect(init?.headers).toBeUndefined();
    const redirect = await marketGateway(api(offers), env, "worker");
    expect(redirect.status).toBe(503);
    expect(redirect.headers.has("Location")).toBe(false);
    expect(local).toHaveBeenCalledTimes(2);
    expect(binding).not.toHaveBeenCalled();
  } finally {
    local.mockRestore();
  }
});

test("只短缓存匿名汇总，强制刷新绕过缓存，缓存异常、不可用响应和明细均不写入", async () => {
  const { env, fetch } = service();
  const put = vi.fn(async () => {});
  const match = vi.fn(async (): Promise<Response | undefined> => undefined);
  const cache = { put, match };
  const read = (path: string, headers?: HeadersInit) =>
    marketGateway(api(path, { headers }), env, undefined, cache);
  await read("cn/crops");
  expect(put).toHaveBeenCalledTimes(1);
  match.mockResolvedValueOnce(Response.json({ cached: true }));
  expect(await (await read("cn/crops")).json()).toEqual({ cached: true });
  expect(fetch).toHaveBeenCalledTimes(1);
  await read("cn/crops", { "Cache-Control": "no-cache" });
  expect(fetch).toHaveBeenCalledTimes(2);
  await read(offers);
  expect(match).toHaveBeenCalledTimes(2);
  expect(put).toHaveBeenCalledTimes(2);
  match.mockRejectedValueOnce(new Error("cache offline"));
  fetch.mockResolvedValueOnce(
    Response.json({ status: "delayed" }, { headers: { "Cache-Control": "private, no-store" } }),
  );
  expect((await read("asia/shop")).status).toBe(200);
  expect(put).toHaveBeenCalledTimes(2);
});
