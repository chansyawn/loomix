import { createServer } from "node:http";
import { once } from "node:events";
import { mkdtemp, mkdir, writeFile, rm, symlink } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { preview } from "vite";
import { expect, test, type TestContext } from "vite-plus/test";
import { localResourceMiddleware } from "./local-resource-server.ts";
import { localResources } from "./local-resources.ts";

async function localServer(context: TestContext) {
  const directory = await mkdtemp(path.join(os.tmpdir(), "loomix-resource-server-"));
  const middleware = localResourceMiddleware(directory);
  const server = createServer((request, response) => {
    middleware(request, response, (error) => response.writeHead(error ? 500 : 418).end());
  });
  context.onTestFinished(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
      server.closeAllConnections();
    });
    await rm(directory, { recursive: true, force: true });
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("缺少测试服务地址");
  return { directory, base: `http://127.0.0.1:${address.port}/resources/` };
}

test("提供全量资料、图片索引及正确的 WebP 响应类型", async (context) => {
  const { directory, base } = await localServer(context);
  const key = `assets/${"a".repeat(64)}.webp`;
  const bytes = Buffer.from("webp response fixture");
  await mkdir(path.join(directory, "assets"));
  await writeFile(path.join(directory, key), bytes);
  await writeFile(path.join(directory, "resource-manifest.json"), "{}");
  await writeFile(path.join(directory, "image-index.json"), "{}");
  await mkdir(path.join(directory, "zh-CN"));
  await writeFile(
    path.join(directory, "zh-CN/dataset.json"),
    JSON.stringify({ gameplayTags: { tags: [] } }),
  );
  const response = await fetch(base + key, { headers: { Range: "bytes=0-1" } });
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toBe("image/webp");
  expect(Buffer.from(await response.arrayBuffer())).toEqual(bytes);
  const manifest = await fetch(base + "resource-manifest.json", {
    headers: { Range: "bytes=0-0" },
  });
  expect(manifest.status).toBe(200);
  expect(manifest.headers.get("content-type")).toBe("application/json; charset=utf-8");
  expect(await manifest.text()).toBe("{}");
  const images = await fetch(base + "image-index.json");
  expect(images.status).toBe(200);
  expect(images.headers.get("content-type")).toBe("application/json; charset=utf-8");
  const dataset = await fetch(base + "zh-CN/dataset.json");
  expect(dataset.status).toBe(200);
  expect(await dataset.json()).toEqual({ gameplayTags: { tags: [] } });
  const head = await fetch(base + key, { method: "HEAD" });
  expect(head.headers.get("content-type")).toBe("image/webp");
  expect(head.headers.get("content-length")).toBe(String(bytes.length));
  expect(await head.text()).toBe("");
  expect((await fetch(base + key.replace(".webp", ".png"))).status).toBe(404);
});

const video = `assets/${"b".repeat(64)}.mp4`;

test("本地生产预览从构建副本分段读取视频，不受活动资源切换影响", async (context) => {
  const root = await mkdtemp(path.join(os.tmpdir(), "loomix-resource-preview-"));
  context.onTestFinished(() => rm(root, { recursive: true, force: true }));
  const outDir = "dist/client";
  const built = path.join(root, outDir, "resources");
  const active = path.join(root, "active");
  const release = `releases/${"c".repeat(64)}`;
  for (const [directory, content] of [
    [built, "0123456789"],
    [active, "abcdefghij"],
  ] as const) {
    await mkdir(path.join(directory, release, "assets"), { recursive: true });
    await writeFile(path.join(directory, release, video), content);
  }
  const server = await preview({
    root,
    configFile: false,
    appType: "custom",
    environments: { client: { build: { outDir } } },
    plugins: [localResources(active)],
    preview: { host: "127.0.0.1", port: 0, open: false },
  });
  context.onTestFinished(() => server.close());
  const address = server.httpServer.address();
  if (!address || typeof address === "string") throw new Error("缺少预览服务地址");
  const url = `http://127.0.0.1:${address.port}/resources/${release}/${video}`;
  const response = await fetch(url, { headers: { Range: "bytes=2-5" } });
  expect(response.status).toBe(206);
  expect(response.headers.get("content-range")).toBe("bytes 2-5/10");
  expect(await response.text()).toBe("2345");
});

test("已安装资源包的视频清单与 MP4 支持 GET 和 HEAD", async (context) => {
  const { directory, base } = await localServer(context);
  const release = `releases/${"a".repeat(64)}/`;
  await mkdir(path.join(directory, release, "assets"), { recursive: true });
  await writeFile(path.join(directory, release, video), "0123456789");
  await writeFile(path.join(directory, release, "video-inventory.json"), "[]");
  const inventory = await fetch(base + release + "video-inventory.json");
  expect(inventory.headers.get("content-type")).toBe("application/json; charset=utf-8");
  expect(await inventory.json()).toEqual([]);

  const url = base + release + video;
  for (const method of ["GET", "HEAD"]) {
    const full = await fetch(url, { method });
    expect(full.status).toBe(200);
    expect(full.headers.get("content-type")).toBe("video/mp4");
    expect(full.headers.get("accept-ranges")).toBe("bytes");
    expect(full.headers.get("content-length")).toBe("10");
    expect(full.headers.has("content-range")).toBe(false);
    expect(await full.text()).toBe(method === "GET" ? "0123456789" : "");

    const partial = await fetch(url, { method, headers: { Range: "bytes=2-5" } });
    expect(partial.status).toBe(206);
    expect(partial.headers.get("content-type")).toBe("video/mp4");
    expect(partial.headers.get("accept-ranges")).toBe("bytes");
    expect(partial.headers.get("content-range")).toBe("bytes 2-5/10");
    expect(partial.headers.get("content-length")).toBe("4");
    expect(await partial.text()).toBe(method === "GET" ? "2345" : "");
  }
});

test("MP4 支持单字节、开放区间、尾段和超出文件长度的终点", async (context) => {
  const { directory, base } = await localServer(context);
  await mkdir(path.join(directory, "assets"));
  await writeFile(path.join(directory, video), "0123456789");
  for (const [range, expected, body] of [
    ["bytes=0-0", "0-0", "0"],
    ["bytes=6-", "6-9", "6789"],
    ["bytes=-2", "8-9", "89"],
    ["bytes=-20", "0-9", "0123456789"],
    ["bytes=8-20", "8-9", "89"],
  ]) {
    const response = await fetch(base + video, { headers: { Range: range } });
    expect(response.status).toBe(206);
    expect(response.headers.get("content-range")).toBe(`bytes ${expected}/10`);
    expect(response.headers.get("content-length")).toBe(String(body.length));
    expect(await response.text()).toBe(body);
  }

  for (const range of ["bytes=10-", "bytes=7-3", "bytes=-0"]) {
    const response = await fetch(base + video, { headers: { Range: range } });
    expect(response.status).toBe(416);
    expect(response.headers.get("accept-ranges")).toBe("bytes");
    expect(response.headers.get("content-range")).toBe("bytes */10");
    expect(await response.text()).toBe("");
  }

  const ignoredRanges: HeadersInit[] = [
    { Range: "bytes=0-1,4-5" },
    { Range: "bytes=0-1", "If-Range": '"old"' },
  ];
  for (const headers of ignoredRanges) {
    const response = await fetch(base + video, { headers });
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("0123456789");
  }
});

test("拒绝非公开文件和指向包内外其他文件的 MP4 符号链接", async (context) => {
  const { directory, base } = await localServer(context);
  const internal = `assets/${"d".repeat(64)}.mp4`;
  await mkdir(path.join(directory, "assets"));
  await writeFile(path.join(directory, "assets/invalid.mp4"), "private");
  await writeFile(path.join(directory, "active.json"), "private");
  await symlink("../active.json", path.join(directory, internal));
  await symlink(import.meta.filename, path.join(directory, video));
  for (const key of [video, internal, "assets/invalid.mp4", "assets/%2e%2e%2factive.json"])
    expect((await fetch(base + key, { headers: { Range: "bytes=0-" } })).status).toBe(404);
});
