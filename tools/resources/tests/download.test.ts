import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, expect, test, vi } from "vite-plus/test";
import {
  websiteViewLocales,
  WEBSITE_RESOURCE_MANIFEST_FILE,
} from "@loomix/schema/website-resources";
import {
  verifyPublishedRelease,
  verifyPublishedSamples,
  immutableCacheControl,
} from "../src/release.ts";
import { writeFixture, writeGuideFixture, imageKey, remoteImageKey } from "./fixture.ts";
import { sha256 } from "../src/files.ts";
import { validateWebsiteResources } from "../src/validate.ts";
import type { ReportProgress } from "../src/transfer.ts";

const directories: string[] = [];
const base = "https://assets.loomix.fun/releases/r1/";
const storageLayout = "shared-media-v1" as const;

function requestPath(input: Parameters<typeof fetch>[0]): string {
  return new URL(input instanceof Request ? input.url : input).pathname;
}

afterEach(async () => {
  await Promise.all(
    directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })),
  );
});
async function fixture() {
  const directory = await mkdtemp(path.join(tmpdir(), "loomix-download-"));
  directories.push(directory);
  await writeFixture(directory, 1);
  const release = await validateWebsiteResources(directory);
  const files = new Map(release.documents.map(({ key, bytes }) => [key, bytes]));
  files.set(remoteImageKey, await readFile(path.join(directory, imageKey)));
  files.set(
    "_complete.json",
    Buffer.from(
      JSON.stringify({
        release: "r1",
        manifestSha256: release.manifestSha256,
        storageLayout,
      }),
    ),
  );
  const request: typeof fetch = (input) => {
    const pathname = requestPath(input);
    const name = pathname.startsWith("/images/")
      ? pathname.slice(1)
      : pathname.slice("/releases/r1/".length);
    const bytes = files.get(name);
    return Promise.resolve(
      new Response(bytes ? new Uint8Array(bytes) : "missing", {
        status: bytes ? 200 : 404,
        headers: {
          "access-control-allow-origin": "https://loomix.fun",
          ...(name === "_complete.json" ? { "cache-control": "no-store" } : {}),
          ...(name === remoteImageKey
            ? { "content-type": "image/webp", "cache-control": immutableCacheControl }
            : {}),
        },
      }),
    );
  };
  return { ...release, directory, files, request };
}

test("downloads and validates every document declared by the immutable release", async () => {
  const { request, manifest } = await fixture();
  expect((await verifyPublishedRelease(base, request)).manifest).toEqual(manifest);
});

test("公网校验重试临时 HTTP 状态和连接故障，且完成标记每次都绕过缓存", async () => {
  const { request } = await fixture();
  const canceled = vi.fn();
  const attempts: RequestInit[] = [];
  const interrupted: typeof fetch = async (input, init) => {
    if (!requestPath(input).endsWith("/_complete.json")) return request(input, init);
    attempts.push(init!);
    if (attempts.length === 1)
      return new Response(new ReadableStream({ cancel: canceled }), { status: 503 });
    if (attempts.length === 2)
      throw new TypeError("fetch failed", { cause: { code: "ENOTFOUND" } });
    return request(input, init);
  };
  const report = vi.fn<ReportProgress>();
  const { manifest } = await verifyPublishedRelease(
    base,
    interrupted,
    undefined,
    undefined,
    report,
  );
  const events = report.mock.calls.map(([event]) => event);
  expect(events.filter(({ phase }) => phase === "retry")).toEqual([
    expect.objectContaining({
      retries: 1,
      key: expect.stringContaining("_complete.json"),
      error: expect.stringContaining("503"),
    }),
    expect.objectContaining({
      retries: 1,
      key: expect.stringContaining("_complete.json"),
      error: expect.stringContaining("fetch failed"),
    }),
  ]);
  expect(events.filter(({ phase }) => phase === "views").at(-1)).toMatchObject({
    completed: manifest.views.files.length,
    total: manifest.views.files.length,
    completedBytes: manifest.views.files.reduce((sum, file) => sum + file.bytes, 0),
  });
  expect(canceled).toHaveBeenCalledOnce();
  expect(attempts.map(({ cache }) => cache)).toEqual(["no-store", "no-store", "no-store"]);
  expect(new Set(attempts.map(({ signal }) => signal)).size).toBe(3);
});

test("公网校验的临时故障最多重试两次", async () => {
  const unavailable = vi.fn<typeof fetch>(async () => new Response(null, { status: 429 }));
  await expect(verifyPublishedRelease(base, unavailable)).rejects.toThrow("HTTP 429");
  expect(unavailable).toHaveBeenCalledTimes(3);
});

test("公网校验重试响应正文中断", async () => {
  const { request } = await fixture();
  let attempts = 0;
  const interrupted: typeof fetch = async (input, init) => {
    if (requestPath(input).endsWith(`/${WEBSITE_RESOURCE_MANIFEST_FILE}`) && ++attempts === 1) {
      const body = new ReadableStream({
        start(controller) {
          controller.error(new TypeError("terminated", { cause: { code: "UND_ERR_SOCKET" } }));
        },
      });
      return new Response(body, { headers: { "access-control-allow-origin": "*" } });
    }
    return request(input, init);
  };
  await expect(verifyPublishedRelease(base, interrupted)).resolves.toBeDefined();
  expect(attempts).toBe(2);
});

test("远程完成标记必须绑定本次上传的 ID 和清单哈希", async () => {
  const { request, manifestSha256 } = await fixture();
  await expect(
    verifyPublishedRelease(base, request, "https://loomix.fun", manifestSha256),
  ).resolves.toBeDefined();
  await expect(
    verifyPublishedRelease(base, request, "https://loomix.fun", "a".repeat(64)),
  ).rejects.toThrow("expected binding");
});
test.each([
  WEBSITE_RESOURCE_MANIFEST_FILE,
  "zh-CN/dataset.json",
  "image-index.json",
  "zh-CN/search-index.json",
  "zh-CN/omnidex/details/1.json",
  "image-inventory.json",
  "video-inventory.json",
])("rejects changed bytes in %s", async (file) => {
  const { files, request } = await fixture();
  files.set(file, Buffer.concat([files.get(file)!, Buffer.from("\n")]));
  const counted = vi.fn(request);
  await expect(verifyPublishedRelease(base, counted)).rejects.toThrow(/SHA-256|校验失败/);
  expect(
    counted.mock.calls.filter(([input]) => requestPath(input).endsWith(`/${file}`)),
  ).toHaveLength(1);
});
test("rejects missing documents and incorrect release identity", async () => {
  const { files, request } = await fixture();
  files.delete("image-inventory.json");
  const counted = vi.fn(request);
  await expect(verifyPublishedRelease(base, counted)).rejects.toThrow("HTTP 404");
  expect(
    counted.mock.calls.filter(([input]) => requestPath(input).endsWith("/image-inventory.json")),
  ).toHaveLength(1);
  files.set(
    "_complete.json",
    Buffer.from(JSON.stringify({ release: "r2", manifestSha256: "a".repeat(64), storageLayout })),
  );
  await expect(verifyPublishedRelease(base, request)).rejects.toThrow("does not match");
});
test("验证公共域名上的共享图片，缺失或字节不正确时失败", async () => {
  const { files, request } = await fixture();
  files.delete(remoteImageKey);
  await expect(verifyPublishedRelease(base, request)).rejects.toThrow(
    `/${remoteImageKey} returned HTTP 404`,
  );
  files.set(remoteImageKey, Buffer.from("wrong"));
  await expect(verifyPublishedRelease(base, request)).rejects.toThrow(
    "Public image verification failed",
  );
});

test("全量验收和预览均按 MP4 哈希抽查视频，核对不可变缓存和 Range 返回的实际字节", async () => {
  const { directory, files, request } = await fixture();
  const payload = Buffer.from(Array.from({ length: 64 }, (_, i) => i));
  const { video } = await writeGuideFixture(directory, payload);
  for (const key of files.keys()) {
    if (key.endsWith(".json") && key !== "_complete.json")
      files.set(key, await readFile(path.join(directory, key)));
  }
  const manifestSha256 = sha256(files.get(WEBSITE_RESOURCE_MANIFEST_FILE)!);
  files.set(
    "_complete.json",
    Buffer.from(JSON.stringify({ release: "r1", manifestSha256, storageLayout })),
  );
  const ranges: (string | null)[] = [];
  const headers = new Headers({
    "access-control-allow-origin": "*",
    "accept-ranges": "bytes",
    "cache-control": immutableCacheControl,
    "content-type": "video/mp4",
  });
  let status = 206;
  let contentRange = "bytes 0-31/64";
  const part = Uint8Array.from(payload.subarray(0, 32));
  const remote: typeof fetch = async (input, init) => {
    if (requestPath(input) !== `/videos/${video.sha256}.mp4`) return request(input, init);
    const range = new Headers(init?.headers).get("range");
    ranges.push(range);
    if (!range) return new Response(new Uint8Array(payload), { headers });
    const partial = new Headers(headers);
    partial.set("content-range", contentRange);
    return new Response(part, { headers: partial, status });
  };
  const preview = () => verifyPublishedSamples(base, remote, "https://loomix.fun", manifestSha256);
  await verifyPublishedRelease(base, remote);
  await preview();
  expect(ranges).toEqual([null, "bytes=0-31", null, "bytes=0-31"]);
  status = 200;
  await expect(preview()).rejects.toThrow("MP4 Range");
  status = 206;
  contentRange = "bytes 0-31/65";
  await expect(preview()).rejects.toThrow("MP4 Range");
  contentRange = "bytes 0-31/64";
  part[1] = 99;
  await expect(preview()).rejects.toThrow("MP4 Range");
  headers.set("content-type", "application/octet-stream");
  await expect(preview()).rejects.toThrow("Public video verification failed");
  headers.set("content-type", "video/mp4");
  headers.set("cache-control", "no-store");
  await expect(preview()).rejects.toThrow("Public video verification failed");
});

test("拒绝 CDN 缓存命中的完成标记", async () => {
  const { request } = await fixture();
  const cachedMarker: typeof fetch = async (input, init) => {
    const response = await request(input, init);
    response.headers.set("cf-cache-status", "HIT");
    return response;
  };
  await expect(verifyPublishedRelease(base, cachedMarker)).rejects.toThrow("must bypass caches");
});
test("公网验收读取全量资料、图片索引和所有声明的派生文档", async () => {
  const { request, documents } = await fixture();
  const counted = vi.fn(request);
  await verifyPublishedRelease(base, counted);
  expect(counted.mock.calls.map(([input]) => requestPath(input)).sort()).toEqual(
    [
      ...documents.map(({ key }) => `/releases/r1/${key}`),
      "/releases/r1/_complete.json",
      `/${remoteImageKey}`,
    ].sort(),
  );
});

test("预览逐语言抽查索引、列表和详情，其他文档的缺失仍由全量验收发现", async () => {
  const { files, request, manifestSha256 } = await fixture();
  files.delete("zh-CN/omnidex/index.json");
  const counted = vi.fn(request);
  await expect(
    verifyPublishedSamples(base, counted, "https://loomix.fun", manifestSha256),
  ).resolves.toBeDefined();
  expect(counted.mock.calls.map(([input]) => requestPath(input)).sort()).toEqual(
    [
      "/releases/r1/_complete.json",
      "/releases/r1/resource-manifest.json",
      ...websiteViewLocales.flatMap((locale) => [
        `/releases/r1/${locale}/plants/items.json`,
        `/releases/r1/${locale}/omnidex/details/1.json`,
        `/releases/r1/${locale}/search-index.json`,
      ]),
      "/releases/r1/image-inventory.json",
      "/releases/r1/video-inventory.json",
      `/${remoteImageKey}`,
    ].sort(),
  );
  await expect(verifyPublishedRelease(base, request)).rejects.toThrow("omnidex/index.json");
});

test.each([
  ["zh-CN/omnidex/details/1.json", "HTTP 404"],
  ["zh-CN/plants/items.json", "校验失败"],
  ["zh-CN/search-index.json", "CORS"],
  [remoteImageKey, "Public image verification failed"],
])("预览抽查拒绝错误样本 %s", async (file, error) => {
  const { files, request, manifestSha256 } = await fixture();
  if (error === "HTTP 404") files.delete(file);
  if (error === "校验失败") files.set(file, Buffer.from("{}"));
  const editedRequest: typeof fetch = async (input, init) => {
    const response = await request(input, init);
    if (requestPath(input).endsWith(`/${file}`)) {
      if (error === "CORS") response.headers.delete("access-control-allow-origin");
      if (file === remoteImageKey) response.headers.set("cache-control", "no-store");
    }
    return response;
  };
  await expect(
    verifyPublishedSamples(base, editedRequest, "https://loomix.fun", manifestSha256),
  ).rejects.toThrow(error);
});

test("rejects resources without website CORS access", async () => {
  const { request } = await fixture();
  const withoutCors = vi.fn<typeof fetch>(async (input, init) => {
    const response = await request(input, init);
    response.headers.delete("access-control-allow-origin");
    return response;
  });
  await expect(verifyPublishedRelease(base, withoutCors)).rejects.toThrow("CORS");
  expect(withoutCors).toHaveBeenCalledOnce();
});

test("checks every resource against the requested Preview origin", async () => {
  const { request, manifest } = await fixture();
  const origin = "https://pr-3-loomix-website.chansyawn.workers.dev";
  const previewRequest: typeof fetch = async (input, init) => {
    expect(new Headers(init?.headers).get("Origin")).toBe(origin);
    const response = await request(input, init);
    response.headers.set("access-control-allow-origin", origin);
    return response;
  };
  expect((await verifyPublishedRelease(base, previewRequest, origin)).manifest).toEqual(manifest);
  await expect(verifyPublishedRelease(base, request, origin)).rejects.toThrow("CORS");
});

test("accepts resources with wildcard CORS access", async () => {
  const { request } = await fixture();
  const wildcardRequest: typeof fetch = async (input, init) => {
    const response = await request(input, init);
    response.headers.set("access-control-allow-origin", "*");
    return response;
  };
  await expect(
    verifyPublishedRelease(
      base,
      wildcardRequest,
      "https://pr-3-loomix-website.chansyawn.workers.dev",
    ),
  ).resolves.toBeDefined();
});
