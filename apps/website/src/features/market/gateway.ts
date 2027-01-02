import { isPreviewHostname } from "@/features/preview/domain";
import { marketQuery, problem, rateLimited } from "@loomix/schema/market/request";
import { refreshGatewayTimeout } from "@loomix/schema/market";
import { demoResponse } from "services/market/demo";

type RateLimiter = { limit: (options: { key: string }) => Promise<{ success: boolean }> };
export type MarketBindings = {
  MARKET?: { fetch: (req: Request) => Promise<Response> };
  MARKET_READ_LIMIT?: RateLimiter;
  MARKET_REFRESH_LIMIT?: RateLimiter;
};

export async function marketGateway(
  request: Request,
  env: MarketBindings,
  cache?: Pick<Cache, "match" | "put"> & Partial<Pick<Cache, "delete">>,
) {
  const url = new URL(request.url);
  const query = marketQuery(request);
  if (query instanceof Response) return query;
  const refresh = query.kind === "refresh";
  if (
    refresh &&
    (request.headers.get("Origin") !== url.origin ||
      request.headers.get("Sec-Fetch-Site") === "cross-site")
  )
    return problem("disabled");
  const route = url.pathname + url.search;
  const internal = new Request("https://market.internal" + route, {
    method: request.method,
    signal: AbortSignal.timeout(refresh ? refreshGatewayTimeout : 8000),
  });
  try {
    // 预览仅使用样例，不依赖 Cloudflare 是否继承了某个生产绑定。
    if (isPreviewHostname(url.hostname)) return await demoResponse(internal);
    if (!env.MARKET) return problem("unavailable");
    if (query.kind === "shop" || query.kind === "crops") {
      const key = new Request(url.origin + url.pathname);
      // 版本冲突时允许绕过匿名缓存一次。缓存故障不影响直接读取绑定。
      if (
        cache &&
        !/no-cache|no-store|max-age=0/i.test(request.headers.get("Cache-Control") ?? "")
      ) {
        const cached = await cache.match(key).catch(() => undefined);
        if (cached) return cached;
      }
      const board = await env.MARKET.fetch(internal);
      if (
        cache &&
        board.status === 200 &&
        board.headers.get("Cache-Control")?.startsWith("public,")
      )
        await cache.put(key, board.clone()).catch(() => undefined);
      return board;
    }
    const limiter = refresh ? env.MARKET_REFRESH_LIMIT : env.MARKET_READ_LIMIT;
    if (!limiter) return problem("disabled");
    const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
    // 网关绑定只提供放行结果，按配置窗口给出保守等待时间。
    if (!(await limiter.limit({ key: ip })).success) return rateLimited("ip", Date.now() + 60_000);
    const result = await env.MARKET.fetch(internal);
    if (query.kind === "refresh" && result.ok && cache?.delete) {
      const path = query.category === "crops" ? "crops" : "shop";
      const summary = new URL("../../" + path, url);
      await cache.delete(new Request(summary)).catch(() => false);
    }
    return result;
  } catch {
    return problem("unavailable");
  }
}
