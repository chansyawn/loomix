import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, expect, test, vi } from "vite-plus/test";
import { WEBSITE_RESOURCE_MANIFEST_FILE } from "@loomix/schema/website-resources";
import { downloadRelease, immutableCacheControl, sha256 } from "../src/release.ts";
import { writeFixture, writeDocuments, imageKey, remoteImageKey } from "./fixture.ts";
import { material } from "../../../packages/schema/tests/fixture.ts";

const directories: string[] = [];
const base = "https://assets.loomix.fun/releases/r1/";
const storageLayout = "shared-images-v1" as const;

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
  const release = await writeFixture(directory);
  const files = new Map<string, Buffer>();
  const load = async () => {
    for (const file of [
      WEBSITE_RESOURCE_MANIFEST_FILE,
      ...release.manifest.files.map((file) => file.path),
    ])
      files.set(file, await readFile(path.join(directory, file)));
    files.set(remoteImageKey, await readFile(path.join(directory, imageKey)));
    files.set(
      "_complete.json",
      Buffer.from(
        JSON.stringify({
          release: "r1",
          manifestSha256: sha256(files.get(WEBSITE_RESOURCE_MANIFEST_FILE)!),
          storageLayout,
        }),
      ),
    );
  };
  await load();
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
  return { ...release, directory, files, load, request };
}

test("downloads and validates every document declared by the immutable release", async () => {
  const { request, dataset } = await fixture();
  expect((await downloadRelease(base, request)).dataset).toEqual(dataset);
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
  await expect(downloadRelease(base, interrupted)).resolves.toBeDefined();
  expect(canceled).toHaveBeenCalledOnce();
  expect(attempts.map(({ cache }) => cache)).toEqual(["no-store", "no-store", "no-store"]);
  expect(new Set(attempts.map(({ signal }) => signal)).size).toBe(3);
});

test("公网校验的临时故障最多重试两次", async () => {
  const unavailable = vi.fn<typeof fetch>(async () => new Response(null, { status: 429 }));
  await expect(downloadRelease(base, unavailable)).rejects.toThrow("HTTP 429");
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
  await expect(downloadRelease(base, interrupted)).resolves.toBeDefined();
  expect(attempts).toBe(2);
});

test("远程完成标记必须绑定本次上传的 ID 和清单哈希", async () => {
  const { request, files } = await fixture();
  const marker = {
    release: "r1",
    manifestSha256: sha256(files.get(WEBSITE_RESOURCE_MANIFEST_FILE)!),
    storageLayout,
  };
  await expect(downloadRelease(base, request, "https://loomix.fun", marker)).resolves.toBeDefined();
  for (const expected of [
    { ...marker, manifestSha256: "a".repeat(64) },
    { ...marker, release: "other" },
  ])
    await expect(downloadRelease(base, request, "https://loomix.fun", expected)).rejects.toThrow(
      "expected completion marker",
    );
});
test.each([
  WEBSITE_RESOURCE_MANIFEST_FILE,
  "zh-CN/catalog.json",
  "zh-CN/gameplay-tags.json",
  "zh-CN/neighbors.json",
  "image-index.json",
])("rejects changed bytes in %s", async (file) => {
  const { files, request } = await fixture();
  files.set(file, Buffer.concat([files.get(file)!, Buffer.from("\n")]));
  const counted = vi.fn(request);
  await expect(downloadRelease(base, counted)).rejects.toThrow(/SHA-256/);
  expect(
    counted.mock.calls.filter(([input]) => requestPath(input).endsWith(`/${file}`)),
  ).toHaveLength(1);
});
test("rejects missing documents and incorrect release identity", async () => {
  const { files, request } = await fixture();
  files.delete("image-index.json");
  const counted = vi.fn(request);
  await expect(downloadRelease(base, counted)).rejects.toThrow("HTTP 404");
  expect(
    counted.mock.calls.filter(([input]) => requestPath(input).endsWith("/image-index.json")),
  ).toHaveLength(1);
  files.set(
    "_complete.json",
    Buffer.from(JSON.stringify({ release: "r2", manifestSha256: "a".repeat(64), storageLayout })),
  );
  await expect(downloadRelease(base, request)).rejects.toThrow("does not match");
});
test("验证公共域名上的共享图片，缺失或字节不正确时失败", async () => {
  const { files, request } = await fixture();
  files.delete(remoteImageKey);
  await expect(downloadRelease(base, request)).rejects.toThrow(
    `/${remoteImageKey} returned HTTP 404`,
  );
  files.set(remoteImageKey, Buffer.from("wrong"));
  await expect(downloadRelease(base, request)).rejects.toThrow("Public image verification failed");
});

test("拒绝 CDN 缓存命中的完成标记", async () => {
  const { request } = await fixture();
  const cachedMarker: typeof fetch = async (input, init) => {
    const response = await request(input, init);
    response.headers.set("cf-cache-status", "HIT");
    return response;
  };
  await expect(downloadRelease(base, cachedMarker)).rejects.toThrow("must bypass caches");
});
test("checks cross-document references even when all byte hashes match", async () => {
  const fixtureData = await fixture();
  fixtureData.dataset.catalog.items[0] = { ...material(1), tagIds: [999] };
  await writeDocuments(fixtureData.directory, fixtureData.dataset, fixtureData.imageIndex);
  await fixtureData.load();
  await expect(downloadRelease(base, fixtureData.request)).rejects.toThrow("Unknown tag 999");
});
test("rejects resources without website CORS access", async () => {
  const { request } = await fixture();
  const withoutCors = vi.fn<typeof fetch>(async (input, init) => {
    const response = await request(input, init);
    response.headers.delete("access-control-allow-origin");
    return response;
  });
  await expect(downloadRelease(base, withoutCors)).rejects.toThrow("CORS");
  expect(withoutCors).toHaveBeenCalledOnce();
});

test("checks every resource against the requested Preview origin", async () => {
  const { request, dataset } = await fixture();
  const origin = "https://pr-3-loomix-website.chansyawn.workers.dev";
  const previewRequest: typeof fetch = async (input, init) => {
    expect(new Headers(init?.headers).get("Origin")).toBe(origin);
    const response = await request(input, init);
    response.headers.set("access-control-allow-origin", origin);
    return response;
  };
  expect((await downloadRelease(base, previewRequest, origin)).dataset).toEqual(dataset);
  await expect(downloadRelease(base, request, origin)).rejects.toThrow("CORS");
});

test("accepts resources with wildcard CORS access", async () => {
  const { request } = await fixture();
  const wildcardRequest: typeof fetch = async (input, init) => {
    const response = await request(input, init);
    response.headers.set("access-control-allow-origin", "*");
    return response;
  };
  await expect(
    downloadRelease(base, wildcardRequest, "https://pr-3-loomix-website.chansyawn.workers.dev"),
  ).resolves.toBeDefined();
});
