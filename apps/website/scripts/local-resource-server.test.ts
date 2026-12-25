import { createServer } from "node:http";
import { once } from "node:events";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { expect, test } from "vite-plus/test";
import { localResourceMiddleware } from "./local-resource-server.ts";

test("提供全量资料、图片索引及正确的 WebP 响应类型", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "loomix-resource-server-"));
  const key = `assets/${"a".repeat(64)}.webp`;
  const bytes = Buffer.from("webp response fixture");
  const middleware = localResourceMiddleware(directory);
  const server = createServer((request, response) => {
    middleware(request, response, () => response.writeHead(404).end());
  });
  try {
    await mkdir(path.join(directory, "assets"));
    await writeFile(path.join(directory, key), bytes);
    await writeFile(path.join(directory, "resource-manifest.json"), "{}");
    await writeFile(path.join(directory, "image-index.json"), "{}");
    await mkdir(path.join(directory, "zh-CN"));
    await writeFile(
      path.join(directory, "zh-CN/dataset.json"),
      JSON.stringify({ gameplayTags: { tags: [] } }),
    );
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Missing server address");
    const base = `http://127.0.0.1:${address.port}/resources/`;
    const response = await fetch(base + key);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/webp");
    expect(Buffer.from(await response.arrayBuffer())).toEqual(bytes);
    const manifest = await fetch(base + "resource-manifest.json");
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
    const video = `videos/${"b".repeat(64)}.mp4`;
    await mkdir(path.join(directory, "videos"));
    await writeFile(path.join(directory, video), "0123456789");
    const metadata = await fetch(base + video, { method: "HEAD" });
    expect(metadata.headers.get("content-type")).toBe("video/mp4");
    expect(metadata.headers.get("accept-ranges")).toBe("bytes");
    expect(metadata.headers.get("content-length")).toBe("10");
    for (const [range, result, span] of [
      ["0-1", "01", "0-1"],
      ["4-", "456789", "4-9"],
      ["-3", "789", "7-9"],
      ["6-18", "6789", "6-9"],
    ]) {
      const part = await fetch(base + video, { headers: { Range: "bytes=" + range } });
      expect(part.status).toBe(206);
      expect(part.headers.get("content-range")).toBe(`bytes ${span}/10`);
      expect(part.headers.get("content-length")).toBe(String(result.length));
      expect(await part.text()).toBe(result);
    }
    for (const range of ["10-", "3-2", "-0", "3-8,9-10"]) {
      const invalid = await fetch(base + video, { headers: { Range: "bytes=" + range } });
      expect(invalid.status).toBe(416);
      expect(invalid.headers.get("content-range")).toBe("bytes */10");
    }
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
      server.closeAllConnections();
    });
    await rm(directory, { recursive: true, force: true });
  }
});
