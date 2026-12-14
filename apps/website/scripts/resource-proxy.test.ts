import { once } from "node:events";
import { createServer } from "node:http";
import { expect, test, vi } from "vite-plus/test";
import { resourceProxy } from "./resource-proxy.ts";

const base = "https://assets.loomix.fun/releases/current/";

test("代理仅转发绑定文档和共享图片，不传递凭证、查询参数或重定向", async () => {
  expect(() => resourceProxy("https://other.example/releases/current/")).toThrow("域名");
  const request = vi.fn<typeof fetch>(
    async () => new Response("{}", { headers: { "set-cookie": "unsafe=1" } }),
  );
  const proxy = resourceProxy(base, request);
  const server = createServer((incoming, response) => {
    void proxy(incoming, response, () => response.writeHead(418).end());
  });
  try {
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("缺少测试服务地址");
    const local = `http://127.0.0.1:${address.port}/resources/`;
    const key = "zh-CN/omnidex/index.json";
    const response = await fetch(`${local}${key}?token=abc`, {
      headers: { cookie: "test=1", authorization: "test" },
    });
    expect(await response.text()).toBe("{}");
    expect(response.headers.has("set-cookie")).toBe(false);
    expect(request).toHaveBeenCalledWith(new URL(key, base), {
      method: "GET",
      redirect: "error",
      signal: expect.any(AbortSignal),
    });
    const image = `${"a".repeat(64)}.webp`;
    expect(
      (await fetch(`${local}assets/${image}`, { method: "HEAD" })).headers.get("content-type"),
    ).toBe("image/webp");
    expect(request).toHaveBeenLastCalledWith(
      new URL(`https://assets.loomix.fun/images/${image}`),
      expect.objectContaining({ method: "HEAD" }),
    );
    for (const invalid of [
      "https://example.org",
      "%2f..%2f.env",
      "assets/bad.webp",
      "_complete.json",
      "releases/old/zh-CN/dataset.json",
    ]) {
      expect((await fetch(local + invalid)).status).toBe(404);
    }
    expect((await fetch(local + key, { method: "POST" })).status).toBe(405);
    expect(request).toHaveBeenCalledTimes(2);
    request.mockResolvedValueOnce(new Response(null, { status: 404 }));
    expect((await fetch(local + key)).status).toBe(404);
    request.mockRejectedValueOnce(new Error("network"));
    expect((await fetch(local + key)).status).toBe(502);
  } finally {
    server.closeAllConnections();
    server.close();
  }
});
