import { once } from "node:events";
import { createServer } from "node:http";
import { expect, test, vi, type TestContext } from "vite-plus/test";
import { resourceProxy } from "./resource-proxy.ts";

const base = "https://assets.loomix.fun/releases/current/";

async function proxyServer(context: TestContext, request: typeof fetch) {
  const proxy = resourceProxy(base, request);
  const server = createServer((incoming, response) => {
    void proxy(incoming, response, () => response.writeHead(418).end());
  });
  context.onTestFinished(() => {
    server.closeAllConnections();
    server.close();
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("缺少测试服务地址");
  return `http://127.0.0.1:${address.port}/resources/`;
}

test("代理仅转发公开资源，不传递凭证、查询参数或重定向", async (context) => {
  expect(() => resourceProxy("https://other.example/releases/current/")).toThrow("域名");
  const request = vi.fn<typeof fetch>(
    async () => new Response("{}", { headers: { "set-cookie": "unsafe=1" } }),
  );
  const local = await proxyServer(context, request);
  const key = "zh-CN/omnidex/index.json";
  const response = await fetch(`${local}${key}?token=abc`, {
    headers: { cookie: "test=1", authorization: "test", Range: "bytes=0-0" },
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
    "assets/bad.mp4",
    `assets/${"a".repeat(64)}.MP4`,
    `assets/${"A".repeat(64)}.mp4`,
    `videos/${"a".repeat(64)}.mp4`,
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
});

const video = `${"c".repeat(64)}.mp4`;

test("视频清单使用绑定版本，代理从共享视频路径转发单段 Range 和响应头", async (context) => {
  const request = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json([]))
    .mockResolvedValueOnce(
      new Response("2345", {
        status: 206,
        headers: {
          "accept-ranges": "bytes",
          "content-range": "bytes 2-5/10",
          "content-length": "4",
          etag: '"video"',
          "set-cookie": "unsafe=1",
        },
      }),
    );
  const local = await proxyServer(context, request);
  const inventory = await fetch(local + "video-inventory.json");
  expect(await inventory.json()).toEqual([]);
  expect(request).toHaveBeenCalledWith(new URL("video-inventory.json", base), expect.anything());

  const response = await fetch(`${local}assets/${video}?token=abc`, {
    headers: {
      Range: "bytes=2-5",
      "If-Range": '"video"',
      Cookie: "test=1",
      Authorization: "test",
    },
  });
  expect(request).toHaveBeenLastCalledWith(new URL(`/videos/${video}`, base), {
    method: "GET",
    headers: { "Accept-Encoding": "identity", Range: "bytes=2-5", "If-Range": '"video"' },
    redirect: "error",
    signal: expect.any(AbortSignal),
  });
  expect(response.status).toBe(206);
  expect(response.headers.get("content-type")).toBe("video/mp4");
  expect(response.headers.get("content-length")).toBe("4");
  expect(response.headers.get("accept-ranges")).toBe("bytes");
  expect(response.headers.get("content-range")).toBe("bytes 2-5/10");
  expect(response.headers.get("etag")).toBe('"video"');
  expect(response.headers.has("set-cookie")).toBe(false);
  expect(await response.text()).toBe("2345");
});

test("视频代理保留 HEAD 的分段长度和 416 的文件总长", async (context) => {
  const request = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(
      new Response(null, {
        status: 206,
        headers: { "content-range": "bytes 8-9/10", "content-length": "2" },
      }),
    )
    .mockResolvedValueOnce(
      new Response("error", {
        status: 416,
        headers: { "accept-ranges": "bytes", "content-range": "bytes */10", "content-length": "5" },
      }),
    );
  const local = await proxyServer(context, request);
  const url = `${local}assets/${video}`;
  const head = await fetch(url, { method: "HEAD", headers: { Range: "bytes=-2" } });
  expect(request).toHaveBeenCalledWith(
    new URL(`/videos/${video}`, base),
    expect.objectContaining({
      method: "HEAD",
      headers: expect.objectContaining({ Range: "bytes=-2" }),
    }),
  );
  expect(head.status).toBe(206);
  expect(head.headers.get("content-length")).toBe("2");
  expect(head.headers.get("content-range")).toBe("bytes 8-9/10");
  expect(await head.text()).toBe("");

  const pastEnd = await fetch(url, { headers: { Range: "bytes=10-" } });
  expect(pastEnd.status).toBe(416);
  expect(pastEnd.headers.get("accept-ranges")).toBe("bytes");
  expect(pastEnd.headers.get("content-range")).toBe("bytes */10");
  expect(pastEnd.headers.get("content-length")).toBe("0");
  expect(await pastEnd.text()).toBe("");
});

test("代理忽略多段 Range，保留上游返回的完整视频", async (context) => {
  const request = vi.fn<typeof fetch>(
    async () =>
      new Response("0123456789", {
        headers: { "accept-ranges": "bytes", "content-length": "10" },
      }),
  );
  const local = await proxyServer(context, request);
  const response = await fetch(`${local}assets/${video}`, {
    headers: { Range: "bytes=0-1,4-5", "If-Range": '"old"' },
  });
  expect(request.mock.calls[0]?.[1]?.headers).toEqual({ "Accept-Encoding": "identity" });
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toBe("video/mp4");
  expect(response.headers.get("content-length")).toBe("10");
  expect(response.headers.has("content-range")).toBe(false);
  expect(await response.text()).toBe("0123456789");
});
