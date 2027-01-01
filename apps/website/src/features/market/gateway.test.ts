import { expect, test, vi } from "vite-plus/test";
import {
  hasMarketData,
  type CropOverview,
  type ShopOverview,
  type ItemOffers,
} from "@loomix/schema/market";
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
    MARKET_REFRESH_LIMIT: { limit: demand },
  };
  return { fetch, allow, demand, env };
}
const refresh = "america/furniture/9/refresh?version=v";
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
  );
  expect(response.status).toBe(200);
  expect(allow).toHaveBeenCalledWith({ key: "192.0.2.9" });
  expect(demand).not.toHaveBeenCalled();
  const internal = fetch.mock.calls[0][0];
  expect(internal.url).toBe("https://market.internal/api/market/v1/" + offers);
  expect([...internal.headers.keys()]).toEqual([]);
  expect(internal.body).toBeNull();
  expect((await marketGateway(api("asia/crops?url=other"), env)).status).toBe(400);
  expect(fetch).toHaveBeenCalledTimes(1);
});
test("补采仅接受同源无正文 POST，明细和补采分别限流，绑定缺失时拒绝", async () => {
  const { env, fetch, allow, demand } = service();
  for (const headers of [
    new Headers(),
    new Headers({ Origin: "https://example.com" }),
    new Headers({ Origin: origin, "Sec-Fetch-Site": "cross-site" }),
  ]) {
    expect((await marketGateway(api(refresh, { method: "POST", headers }), env)).status).toBe(403);
  }
  expect(demand).not.toHaveBeenCalled();
  demand.mockResolvedValue({ success: false });
  const response = await marketGateway(
    api(refresh, { method: "POST", headers: { Origin: origin } }),
    env,
  );
  expect(response.status).toBe(429);
  expect(response.headers.get("Retry-After")).toBe("60");
  expect(allow).not.toHaveBeenCalled();
  expect((await marketGateway(api(offers), { MARKET: env.MARKET })).status).toBe(403);
  expect(fetch).not.toHaveBeenCalled();
  expect((await marketGateway(api("cn/shop"), {})).status).toBe(503);
  fetch.mockRejectedValueOnce(new Error("sensitive upstream failure"));
  const bad = await marketGateway(api("cn/crops"), env);
  expect(await bad.json()).toEqual({ code: "unavailable" });
  expect(bad.headers.get("Cache-Control")).toBe("private, no-store");
});

test("完整单品报价只经过明细限流，保留筛选且不进入匿名缓存", async () => {
  const { env, fetch, allow, demand } = service();
  const cache = { match: vi.fn(), put: vi.fn() };
  const path = offers + "&onlyWithCode=true";
  expect((await marketGateway(api(path), env, cache)).status).toBe(200);
  expect(fetch.mock.calls[0][0].url).toBe("https://market.internal/api/market/v1/" + path);
  allow.mockResolvedValueOnce({ success: false });
  expect((await marketGateway(api(path), env, cache)).status).toBe(429);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(demand).not.toHaveBeenCalled();
  expect(cache.match).not.toHaveBeenCalled();
  expect(cache.put).not.toHaveBeenCalled();
});
test("本地模拟暂停补采后仍可读本轮完整报价，过期后清空，始终隔离真实绑定和缓存", async () => {
  const { env, fetch, allow, demand } = service();
  const cache = { match: vi.fn(), put: vi.fn(), delete: vi.fn() };
  const local = "http://localhost:3250";
  for (const mode of ["paused", "expired"]) {
    const headers = { "X-Loomix-Market-Debug": mode, Origin: local };
    const read = (path: string, method = "GET") =>
      marketGateway(api(path, { headers, method }, local), env, cache);
    const summary = await read("cn/crops");
    expect(summary.headers.get("Cache-Control")).toBe("private, no-store");
    const { crops } = (await summary.json()) as CropOverview;
    const { clothing, furniture } = (await (await read("asia/shop")).json()) as ShopOverview;
    for (const board of [crops, clothing, furniture]) {
      if (mode === "paused") {
        if (!hasMarketData(board)) throw new Error("缺少本轮行情");
        expect(board).toMatchObject({ status: "delayed", canRefresh: false });
        expect(board.items.length).toBeGreaterThan(0);
        expect(board.items.every((item) => item.withCodeCount > 0)).toBe(true);
      } else {
        expect(board).toEqual({ status: "unavailable" });
      }
    }
    if (hasMarketData(crops) && hasMarketData(furniture)) {
      expect(crops.items[0]).toMatchObject({ maxPrice: 18, maxPriceWithCode: 17 });
      for (const [prefix, board] of [
        ["cn/crops/120027", crops],
        ["asia/furniture/1128", furniture],
      ] as const) {
        const suffix = "?version=" + board.version;
        const result = await read(prefix + "/offers" + suffix + "&onlyWithCode=true");
        const data = (await result.json()) as ItemOffers;
        expect(result.status).toBe(200);
        expect(data.offers.length).toBeGreaterThan(0);
        expect(
          data.offers.every(
            (offer) => offer.uid && offer.visitCode && offer.lastSeenAt === board.updatedAt,
          ),
        ).toBe(true);
        expect((await read(prefix + "/refresh" + suffix, "POST")).status).toBe(503);
      }
    } else {
      expect((await read("cn/crops/120027/offers?version=old")).status).toBe(409);
      expect((await read("cn/crops/120027/refresh?version=old", "POST")).status).toBe(409);
    }
  }
  for (const call of [fetch, allow, demand, cache.match, cache.put, cache.delete])
    expect(call).not.toHaveBeenCalled();
});

test("PR 预览独立使用演示数据，本地与正式站都通过绑定发起补采", async () => {
  const { env, fetch, demand } = service();
  const preview = await marketGateway(
    api("asia/crops", undefined, "https://pr-123.preview.loomix.fun"),
    env,
  );
  expect(preview.headers.get("X-Loomix-Sample")).toBe("demo");
  expect(await preview.json()).toMatchObject({ server: "asia" });
  expect(fetch).not.toHaveBeenCalled();
  for (const base of ["http://localhost:3250", origin]) {
    const result = await marketGateway(
      api(
        refresh,
        { method: "POST", headers: { Origin: base, Authorization: "Bearer dummy" } },
        base,
      ),
      env,
    );
    expect(result.status).toBe(200);
    const internal = fetch.mock.calls.at(-1)![0];
    expect(internal.method).toBe("POST");
    expect([...internal.headers.keys()]).toEqual([]);
    expect(internal.url).toBe("https://market.internal/api/market/v1/" + refresh);
  }
  expect(demand).toHaveBeenCalledTimes(2);
});

test("只短缓存匿名汇总，强制刷新绕过缓存，缓存异常、不可用响应和明细均不写入", async () => {
  const { env, fetch } = service();
  const put = vi.fn(async () => {});
  const match = vi.fn(async (): Promise<Response | undefined> => undefined);
  const cache = { put, match };
  const read = (path: string, headers?: HeadersInit) =>
    marketGateway(api(path, { headers }), env, cache);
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

test("补采成功只清理对应区服和板块的匿名汇总，失败沿用旧缓存", async () => {
  const { env, fetch } = service();
  const deleted = vi.fn(async (_key: RequestInfo | URL) => true);
  const cache = { match: vi.fn(), put: vi.fn(), delete: deleted };
  const post = (path: string) =>
    marketGateway(api(path, { method: "POST", headers: { Origin: origin } }), env, cache);
  await post(refresh);
  await post("asia/crops/1/refresh?version=v&ifEmpty=true");
  fetch.mockResolvedValueOnce(new Response(null, { status: 409 }));
  await post(refresh);
  expect(deleted.mock.calls.map(([key]) => (key as Request).url)).toEqual([
    origin + "/api/market/v1/america/shop",
    origin + "/api/market/v1/asia/crops",
  ]);
  expect(cache.match).not.toHaveBeenCalled();
  expect(cache.put).not.toHaveBeenCalled();
});
