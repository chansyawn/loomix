import { describe, expect, it, vi } from "vite-plus/test";
import { handleMonitoring } from "./tunnel";

const config = { origin: "https://loomix.fun", dsn: "https://public@ingest.example/123" };
const endpoint = `${config.origin}/monitoring`;
const envelope = `${JSON.stringify({ dsn: config.dsn })}\n{"type":"event"}\n{"message":"资料加载失败"}`;

describe("同源错误上报", () => {
  it.each([200, 429])("保留事件字节与 %i 响应的限流信息", async (status) => {
    const upstream = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(null, {
        status,
        headers: { "Retry-After": "60", "X-Sentry-Rate-Limits": "60:error" },
      }),
    );
    const request = new Request(endpoint, {
      method: "POST",
      body: envelope,
      headers: { Origin: config.origin, Cookie: "test=private", Authorization: "private" },
    });
    const response = await handleMonitoring(request, config, upstream);
    expect(response.status).toBe(status);
    expect(response.headers.get("Retry-After")).toBe("60");
    expect(response.headers.get("X-Sentry-Rate-Limits")).toBe("60:error");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    const [url, init] = upstream.mock.calls[0];
    expect(url).toEqual(
      new URL("https://ingest.example/api/123/envelope/?sentry_key=public&sentry_version=7"),
    );
    expect(init?.headers).toEqual({ "Content-Type": "application/x-sentry-envelope" });
    expect(init?.redirect).toBe("manual");
    expect(init?.body).toEqual(new TextEncoder().encode(envelope));
  });

  it.each([
    [new Request(endpoint), config, 405],
    [new Request(endpoint), null, 404],
    [new Request("https://pr-1.preview.loomix.fun/monitoring"), config, 404],
    [
      new Request(endpoint, { method: "POST", headers: { Origin: "https://other.example" } }),
      config,
      403,
    ],
    [new Request(endpoint, { method: "POST", body: "{}" }), config, 400],
    [new Request(endpoint, { method: "POST", body: '{"dsn":"other"}\n' }), config, 403],
    [new Request(endpoint, { method: "POST", body: "x".repeat(1024 * 1024 + 1) }), config, 413],
  ] as const)("无效请求被就地拒绝 %#", async (request, settings, status) => {
    const upstream = vi.fn<typeof fetch>();
    expect((await handleMonitoring(request, settings, upstream)).status).toBe(status);
    expect(upstream).not.toHaveBeenCalled();
  });

  it("上游不可用时返回不可缓存的失败响应", async () => {
    const response = await handleMonitoring(
      new Request(endpoint, { method: "POST", body: envelope }),
      config,
      vi.fn<typeof fetch>().mockRejectedValue(new TypeError("offline")),
    );
    expect(response.status).toBe(502);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });
});
