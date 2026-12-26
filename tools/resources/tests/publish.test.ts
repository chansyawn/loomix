import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { setImmediate } from "node:timers/promises";
import { gunzipSync, gzipSync } from "node:zlib";
import {
  S3Client,
  type PutObjectCommand,
  type GetObjectCommand,
  type HeadObjectCommand,
} from "@aws-sdk/client-s3";
import { WEBSITE_RESOURCE_FORMAT_VERSION } from "@loomix/schema/website-resources";
import { afterEach, expect, test, vi } from "vite-plus/test";
import { publishValidatedContent } from "../src/publish.ts";
import type { UploadProgress } from "../src/transfer.ts";
import { immutableCacheControl, parseReleaseBase } from "../src/release.ts";
import { sha256 } from "../src/files.ts";
import { createR2Store, ObjectMissingError, reportStorageRetries } from "../src/store.ts";
import type { ReleaseStore } from "../src/store.ts";
import { validateWebsiteResources } from "../src/website-resources.ts";
import { writeFixture, webp, imageKey, remoteImageKey } from "./fixture.ts";
const directories: string[] = [];
const date = new Date("2026-11-17T06:30:00Z");
const firstId = `20261117-gtest-f${WEBSITE_RESOURCE_FORMAT_VERSION}-r001`;
const secondId = `20261117-gtest-f${WEBSITE_RESOURCE_FORMAT_VERSION}-r002`;
const firstPrefix = `releases/${firstId}/`;
const videoBytes = Buffer.from("encoded video");
const videoHash = sha256(videoBytes);
const remoteVideoKey = `videos/${videoHash}.mp4`;
async function preparedRelease(directory: string) {
  return validateWebsiteResources(directory);
}
async function preparedVideoRelease() {
  const directory = await fixture();
  const content = await preparedRelease(directory);
  // 上传器接收已校验的文件，这里仅模拟要传输的原始字节。
  const key = `assets/${videoHash}.mp4`;
  const file = path.join(directory, key);
  await writeFile(file, videoBytes);
  content.videoFiles.push({ key, path: file, sha256: videoHash, size: videoBytes.length });
  return content;
}
async function publishRelease(
  directory: string,
  store: ReleaseStore,
  onProgress?: (progress: UploadProgress) => void,
) {
  return publishValidatedContent(await preparedRelease(directory), store, onProgress, date);
}
async function fixture(imageCount = 1): Promise<string> {
  const directory = await mkdtemp(path.join(tmpdir(), "loomix-publisher-"));
  directories.push(directory);
  await writeFixture(directory, imageCount);
  return directory;
}
afterEach(async () => {
  vi.restoreAllMocks();
  await Promise.all(
    directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })),
  );
});

function memoryStore(failKey?: string): { store: ReleaseStore; objects: Map<string, Uint8Array> } {
  const objects = new Map<string, Uint8Array>();
  return {
    objects,
    store: {
      async tryReserve(key, bytes, contentType) {
        if (key.endsWith(".webp")) expect(contentType).toBe("image/webp");
        if (key.endsWith(".mp4")) expect(contentType).toBe("video/mp4");
        if (key === failKey) throw new Error(`Write rejected: ${key}`);
        if (objects.has(key)) return false;
        objects.set(key, bytes);
        return true;
      },
      async put(key, bytes, _contentType, _hash, _cacheControl, encoding) {
        if (key.endsWith(".json") && !key.endsWith("_complete.json")) {
          expect(encoding).toBe("gzip");
        }
        if (key === failKey || objects.has(key)) throw new Error(`Write rejected: ${key}`);
        objects.set(key, bytes);
      },
      async verify(key, size, hash) {
        const bytes = objects.get(key);
        if (!bytes) throw new ObjectMissingError(`Missing: ${key}`);
        if (bytes.length !== size || sha256(bytes) !== hash) throw new Error("Verification failed");
      },
      async list(prefix) {
        return [...objects]
          .filter(([key]) => key.startsWith(prefix))
          .map(([key, bytes]) => ({ key, size: bytes.length, modified: date }));
      },
    },
  };
}

test("发布完整版本，再次发布时占用新序号而不覆盖旧版本", async () => {
  const directory = await fixture();
  const { store, objects } = memoryStore();
  const marker = await publishRelease(directory, store);
  expect(marker).toEqual({
    release: firstId,
    manifestSha256: sha256(gunzipSync(objects.get(`${firstPrefix}resource-manifest.json`)!)),
    storageLayout: "shared-media-v1",
    uploadedImageCount: 1,
    reusedImageCount: 0,
    uploadedVideoCount: 0,
    reusedVideoCount: 0,
  });
  expect([...objects.keys()].at(-1)).toBe(`releases/${firstId}/_complete.json`);
  expect(objects.has(`releases/${firstId}/zh-CN/neighbors/index.json`)).toBe(true);
  expect(objects.has(`releases/${firstId}/zh-CN/starsea/index.json`)).toBe(true);
  expect(objects.has(`releases/${firstId}/zh-CN/vignettes/index.json`)).toBe(true);
  expect(objects.has(`${firstPrefix}zh-CN/search-index.json`)).toBe(true);
  expect(objects.has(`${firstPrefix}zh-CN/dataset.json`)).toBe(true);
  expect(objects.has(`${firstPrefix}image-index.json`)).toBe(true);
  expect(gunzipSync(objects.get(`${firstPrefix}video-inventory.json`)!).toString()).toBe("[]");
  expect(objects.has(`${firstPrefix}zh-CN/catalog.json`)).toBe(false);

  const write = vi.spyOn(store, "tryReserve");
  expect(await publishRelease(directory, store)).toMatchObject({
    release: secondId,
    uploadedImageCount: 0,
    reusedImageCount: 1,
  });
  expect(write.mock.calls.map(([key]) => key)).toEqual([
    `releases/${firstId}/_upload.json`,
    `releases/${secondId}/_upload.json`,
  ]);
  expect([...objects.keys()].filter((key) => key.endsWith(".webp"))).toEqual([remoteImageKey]);
  expect(objects.has(`releases/${firstId}/_complete.json`)).toBe(true);
});

test("正常上传只在写完资料后批量核对版本对象", async () => {
  const content = await preparedRelease(await fixture(0));
  const { store, objects } = memoryStore();
  const list = store.list.bind(store);
  const inventory = vi.spyOn(store, "list").mockImplementation(async (prefix) => {
    expect(objects.has(`${prefix}_complete.json`)).toBe(false);
    return list(prefix);
  });
  const verify = vi.spyOn(store, "verify");
  await publishValidatedContent(content, store, undefined, date);
  expect(inventory.mock.calls).toEqual([[firstPrefix]]);
  expect(verify.mock.calls.map(([key]) => key)).toEqual([`${firstPrefix}_complete.json`]);
});

test.each([
  { problem: "missing", message: "版本对象缺失" },
  { problem: "extra", message: "版本前缀包含非预期对象" },
  { problem: "wrong size", message: "版本对象大小不符" },
])("批量核对失败时不写入完成标记：$problem", async ({ problem, message }) => {
  const content = await preparedRelease(await fixture(0));
  const { store, objects } = memoryStore();
  const key = `${firstPrefix}${content.documents[0].key}`;
  const list = store.list.bind(store);
  store.list = async (prefix) => {
    const inventory = await list(prefix);
    const object = inventory.find((entry) => entry.key === key)!;
    if (problem === "missing") return inventory.filter((entry) => entry !== object);
    if (problem === "extra") return [...inventory, { ...object, key: `${prefix}extra.json` }];
    object.size += 1;
    return inventory;
  };
  await expect(publishValidatedContent(content, store, undefined, date)).rejects.toThrow(message);
  expect(objects.has(`${firstPrefix}_complete.json`)).toBe(false);
});

test.each([true, false])("写入异常时只复核受影响对象的大小与摘要：%s", async (matching) => {
  const content = await preparedRelease(await fixture(0));
  const { store, objects } = memoryStore();
  const key = `${firstPrefix}${content.documents[0].key}`;
  const put = store.put.bind(store);
  store.put = async (name, bytes, ...options) => {
    if (name !== key) return put(name, bytes, ...options);
    const stored = Buffer.from(bytes);
    if (!matching) stored[0] ^= 1;
    await put(name, stored, ...options);
    throw new Error("Response lost");
  };
  const verify = vi.spyOn(store, "verify");
  const publication = publishValidatedContent(content, store, undefined, date);
  if (matching) {
    await expect(publication).resolves.toMatchObject({ release: firstId });
  } else {
    await expect(publication).rejects.toThrow("Verification failed");
  }
  expect(verify.mock.calls.map(([name]) => name)).toEqual(
    matching ? [key, `${firstPrefix}_complete.json`] : [key],
  );
  expect(objects.has(`${firstPrefix}_complete.json`)).toBe(matching);
});

test("an interrupted upload cannot produce a completion marker or reuse its release ID", async () => {
  const directory = await fixture();
  const { store, objects } = memoryStore(`releases/${firstId}/image-inventory.json`);
  await expect(publishRelease(directory, store)).rejects.toThrow("Write rejected");
  expect(objects.has(`releases/${firstId}/_complete.json`)).toBe(false);
  expect((await publishRelease(directory, store)).release).toBe(secondId);
});

test("a reservation storage error is not reported as an existing release", async () => {
  const directory = await fixture();
  const { store } = memoryStore(`releases/${firstId}/_upload.json`);
  const reserve = vi.spyOn(store, "tryReserve");
  await expect(publishRelease(directory, store)).rejects.toMatchObject({
    release: firstId,
    phase: "reservation",
    message: expect.stringContaining("Write rejected"),
  });
  expect(reserve).toHaveBeenCalledTimes(1);
});

test.each([
  { name: "PreconditionFailed", status: undefined, reserved: false },
  { name: "S3ServiceException", status: 412, reserved: false },
  { name: "ConditionalRequestConflict", status: 409, reserved: false },
  { name: "AccessDenied", status: 403, reserved: true },
  { name: "NetworkingError", status: undefined, reserved: true },
])(
  "R2 reservation maps only conditional conflicts to existing objects: $name",
  async (testCase) => {
    const error = new Error(testCase.name);
    error.name = testCase.name;
    if (testCase.status !== undefined) {
      Object.assign(error, { $metadata: { httpStatusCode: testCase.status } });
    }
    vi.spyOn(S3Client.prototype, "send").mockRejectedValue(error);
    const store = createR2Store("a".repeat(32), "bucket", "key", "secret");
    const reservation = store.tryReserve(
      "releases/r1/_upload.json",
      Buffer.from("{}"),
      "application/json",
      "hash",
    );

    if (testCase.reserved) {
      await expect(reservation).rejects.toBe(error);
    } else {
      await expect(reservation).resolves.toBe(false);
    }
  },
);

test("SDK 重试统计排除首次请求，并保留失败对象和错误类型", () => {
  const events: UploadProgress[] = [];
  const report = (event: UploadProgress) => events.push(event);
  reportStorageRetries(report, "first", { $metadata: { attempts: 1 } });
  reportStorageRetries(report, "unknown", new Error("no metadata"));
  reportStorageRetries(report, "index.json", { $metadata: { attempts: 3 } });
  reportStorageRetries(
    report,
    "dataset.json",
    Object.assign(new Error("TLS"), {
      name: "TimeoutError",
      $metadata: { attempts: 5 },
    }),
  );
  expect(events).toEqual([
    { phase: "retry", key: "index.json", retries: 2 },
    { phase: "retry", key: "dataset.json", retries: 4, error: "TimeoutError: TLS" },
  ]);
});

test("并发发布通过原子预留获得不同序号，共用图片和视频", async () => {
  const content = await preparedVideoRelease();
  const { store } = memoryStore();
  const results = await Promise.all([
    publishValidatedContent(content, store, undefined, date),
    publishValidatedContent(content, store, undefined, date),
  ]);
  expect(results.map((result) => result.release).sort()).toEqual([firstId, secondId]);
  expect(results.map((result) => result.uploadedImageCount)).toEqual(
    expect.arrayContaining([0, 1]),
  );
  expect(results.map((result) => result.reusedImageCount)).toEqual(expect.arrayContaining([0, 1]));
  expect(results.map((result) => result.uploadedVideoCount)).toEqual(
    expect.arrayContaining([0, 1]),
  );
  expect(results.map((result) => result.reusedVideoCount)).toEqual(expect.arrayContaining([0, 1]));
});

test("存储端写入 gzip 元数据，维护工具读取时还原原始 JSON", async () => {
  const raw = Buffer.from('{"version":1}');
  const compressed = gzipSync(raw);
  const client: { send(command: PutObjectCommand | GetObjectCommand): Promise<unknown> } =
    S3Client.prototype;
  const send = vi
    .spyOn(client, "send")
    .mockResolvedValueOnce({})
    .mockResolvedValueOnce({
      ContentEncoding: "gzip",
      Body: { transformToByteArray: async () => compressed },
    });
  const store = createR2Store("a".repeat(32), "bucket", "key", "secret");
  await store.put(
    "index.json",
    compressed,
    "application/json",
    sha256(compressed),
    undefined,
    "gzip",
  );
  expect(send.mock.calls[0]?.[0]).toMatchObject({
    input: { ContentEncoding: "gzip", Body: compressed },
  });
  expect(await store.read("index.json")).toEqual(raw);
});

test("新增图片只上传缺失的共享对象", async () => {
  const { store } = memoryStore();
  await publishRelease(await fixture(), store);
  expect(await publishRelease(await fixture(2), store)).toMatchObject({
    uploadedImageCount: 1,
    reusedImageCount: 1,
  });
});

test("共享视频按原始字节上传和复用，独立统计图片、视频和校验进度", async () => {
  const content = await preparedVideoRelease();
  const { store, objects } = memoryStore();
  objects.set(remoteImageKey, webp);
  const reserve = vi.spyOn(store, "tryReserve");
  const updates: UploadProgress[] = [];
  const report = (event: UploadProgress) => updates.push(event);
  expect(await publishValidatedContent(content, store, report, date)).toMatchObject({
    uploadedImageCount: 0,
    reusedImageCount: 1,
    uploadedVideoCount: 1,
    reusedVideoCount: 0,
  });
  expect(await publishValidatedContent(content, store, report, date)).toMatchObject({
    uploadedVideoCount: 0,
    reusedVideoCount: 1,
  });
  expect(reserve.mock.calls.filter(([key]) => key.endsWith(".mp4"))).toEqual([
    [remoteVideoKey, videoBytes, "video/mp4", videoHash],
  ]);
  expect(objects.get(remoteVideoKey)).toEqual(videoBytes);
  const start = {
    phase: "videos",
    total: 1,
    completed: 0,
    totalBytes: videoBytes.length,
    completedBytes: 0,
  };
  const end = { ...start, completed: 1, completedBytes: videoBytes.length };
  expect(updates.filter(({ phase }) => phase === "videos")).toEqual([start, end, start, end]);
});

test("视频被并发占用后复核远端内容，摘要不符时终止发布", async () => {
  const content = await preparedVideoRelease();
  const { store, objects } = memoryStore();
  const reserve = store.tryReserve.bind(store);
  store.tryReserve = async (key, ...args) => {
    if (key !== remoteVideoKey) return reserve(key, ...args);
    objects.set(key, Buffer.alloc(videoBytes.length));
    return false;
  };
  await expect(publishValidatedContent(content, store, undefined, date)).rejects.toThrow(
    "Verification failed",
  );
  expect(objects.has(`${firstPrefix}_complete.json`)).toBe(false);
});

test.each([
  { key: remoteImageKey, bytes: webp, contentType: "image/webp" },
  { key: remoteVideoKey, bytes: videoBytes, contentType: "video/mp4" },
])(
  "R2 共享媒体保持原始编码并校验 MIME 和缓存元数据：$contentType",
  async ({ key, bytes, contentType }) => {
    const hash = sha256(bytes);
    const metadata = {
      ContentType: contentType,
      ContentLength: bytes.length,
      CacheControl: immutableCacheControl,
      Metadata: { sha256: hash },
    };
    const client: { send(command: PutObjectCommand | HeadObjectCommand): Promise<unknown> } =
      S3Client.prototype;
    const send = vi.spyOn(client, "send").mockResolvedValue(metadata);
    const store = createR2Store("a".repeat(32), "bucket", "key", "secret");
    expect(await store.tryReserve(key, bytes, contentType, hash)).toBe(true);
    expect(send.mock.calls[0][0].input).toMatchObject({
      Key: key,
      Body: bytes,
      IfNoneMatch: "*",
      ContentType: contentType,
      ContentEncoding: undefined,
      CacheControl: immutableCacheControl,
      Metadata: { sha256: hash },
    });
    await store.verify(key, bytes.length, hash);
    for (const mismatch of [
      { ContentType: "application/octet-stream" },
      { CacheControl: "no-store" },
      { ContentEncoding: "gzip" },
      { ContentLength: bytes.length + 1 },
      { Metadata: { sha256: "0".repeat(64) } },
    ]) {
      send.mockResolvedValueOnce({ ...metadata, ...mismatch });
      await expect(store.verify(key, bytes.length, hash)).rejects.toThrow(
        "Remote object verification failed",
      );
    }
  },
);

test.each([403, 404, 503])("只有 HTTP 404 被识别为对象缺失：%s", async (status) => {
  const error = Object.assign(new Error("HEAD failed"), { $metadata: { httpStatusCode: status } });
  vi.spyOn(S3Client.prototype, "send").mockRejectedValue(error);
  const store = createR2Store("a".repeat(32), "bucket", "key", "secret");
  const result = store.verify(remoteImageKey, webp.length, sha256(webp));
  if (status === 404) await expect(result).rejects.toBeInstanceOf(ObjectMissingError);
  else await expect(result).rejects.toBe(error);
});

test("a failed remote integrity check prevents completion", async () => {
  const directory = await fixture();
  const { store, objects } = memoryStore();
  store.verify = async () => {
    throw new Error("Remote integrity mismatch");
  };
  await expect(publishRelease(directory, store)).rejects.toThrow("Remote integrity mismatch");
  expect(objects.has(`releases/${firstId}/_complete.json`)).toBe(false);
});

test("rejects missing, extra, corrupt, and invalidly referenced images before publication", async () => {
  const directory = await fixture();
  await writeFile(path.join(directory, imageKey), Buffer.from("corrupt"));
  await expect(validateWebsiteResources(directory)).rejects.toThrow("SHA-256 or size mismatch");
  await rm(path.join(directory, imageKey));
  await expect(validateWebsiteResources(directory)).rejects.toThrow("exactly the declared");
  await writeFile(path.join(directory, imageKey), webp);
  await writeFile(path.join(directory, "assets/extra.webp"), webp);
  await expect(validateWebsiteResources(directory)).rejects.toThrow("exactly the declared");
  await rm(path.join(directory, "assets/extra.webp"));
  await writeFile(path.join(directory, "zh-CN/dataset.json"), "{}");
  await expect(validateWebsiteResources(directory)).rejects.toThrow();
});

test("rejects a non-WebP or truncated container even when its hash matches", async () => {
  for (const bytes of [Buffer.from("not a WebP image"), webp.subarray(0, webp.length - 2)]) {
    const directory = await mkdtemp(path.join(tmpdir(), "loomix-corrupt-image-"));
    directories.push(directory);
    await writeFixture(directory, 1, [bytes]);
    await expect(validateWebsiteResources(directory)).rejects.toThrow("Invalid WebP container");
  }
});
test("拒绝外层长度有效但像素不完整的 WebP", async () => {
  const bytes = Buffer.from(webp.subarray(0, 24));
  bytes.writeUInt32LE(bytes.length - 8, 4);
  const directory = await mkdtemp(path.join(tmpdir(), "loomix-incomplete-image-"));
  directories.push(directory);
  await writeFixture(directory, 1, [bytes]);
  await expect(validateWebsiteResources(directory)).rejects.toThrow("Invalid complete WebP image");
});
test.each(["../escape", "r1/path", "", ".", ".."])("rejects unsafe release ID %s", (release) => {
  expect(() => parseReleaseBase(`https://assets.loomix.fun/releases/${release}/`)).toThrow();
});

test("requires an immutable HTTPS release base", () => {
  expect(
    parseReleaseBase("https://assets.loomix.fun/releases/20261201-g1.0.0-f35-r001/").pathname,
  ).toBe("/releases/20261201-g1.0.0-f35-r001/");
  for (const value of [
    "http://assets.loomix.fun/releases/r1/",
    "https://assets.loomix.fun/latest/",
    "https://assets.loomix.fun/releases/r1/?q=1",
  ]) {
    expect(() => parseReleaseBase(value)).toThrow();
  }
});

test("allows a regular directory placeholder without publishing it", async () => {
  const directory = await fixture();
  await writeFile(path.join(directory, ".gitkeep"), "");
  const content = await preparedRelease(directory);
  expect(content.imageFiles.map((image) => image.key)).toEqual([imageKey]);
  const { store, objects } = memoryStore();
  await publishRelease(directory, store);
  expect([...objects.keys()].some((key) => key.endsWith(".gitkeep"))).toBe(false);
  await rm(path.join(directory, ".gitkeep"));
  await mkdir(path.join(directory, ".gitkeep"));
  await expect(validateWebsiteResources(directory)).rejects.toThrow("regular file");
});

function deferred() {
  let resolve = () => {};
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

test.each([
  { jobs: undefined, limit: 16 },
  { jobs: 3, limit: 3 },
])("文档上传并发上限为 $limit，全部写完后才核对清单", async ({ jobs, limit }) => {
  const content = await preparedRelease(await fixture(0));
  const document = content.documents[0];
  content.documents = Array.from({ length: limit + 1 }, (_, index) => ({
    ...document,
    key: `document-${index}.json`,
  }));
  const { store } = memoryStore();
  const put = store.put.bind(store);
  const list = vi.spyOn(store, "list");
  const gate = deferred();
  let started = 0;
  store.put = async (key, ...args) => {
    if (key.includes("/document-")) {
      started++;
      await gate.promise;
    }
    await put(key, ...args);
  };
  const publication = publishValidatedContent(content, store, undefined, date, jobs);
  try {
    await vi.waitFor(() => expect(started).toBe(limit));
    expect(list).not.toHaveBeenCalled();
  } finally {
    gate.resolve();
    await publication;
  }
  expect(started).toBe(limit + 1);
  expect(list).toHaveBeenCalledExactlyOnceWith(firstPrefix);
});

test("progress counts remotely verified images and bytes in concurrent completion order", async () => {
  const directory = await fixture(3);
  const content = await preparedRelease(directory);
  const { store } = memoryStore();
  const verify = store.verify.bind(store);
  const gate = deferred();
  const otherImages = deferred();
  const updates: UploadProgress[] = [];
  const held = content.imageFiles[0];
  store.verify = async (key, size, hash) => {
    await verify(key, size, hash);
    if (key === `images/${held.sha256}.webp`) await gate.promise;
  };
  const publication = publishRelease(directory, store, (progress) => {
    updates.push(progress);
    if (progress.phase === "images" && progress.completed === 2) otherImages.resolve();
  });
  try {
    await otherImages.promise;
    const images = updates.flatMap((event) => (event.phase === "images" ? [event] : []));
    expect(images.map((event) => event.completed)).toEqual([0, 1, 2]);
    expect(images.at(-1)?.completedBytes).toBe(
      content.imageFiles.slice(1).reduce((sum, image) => sum + image.size, 0),
    );
  } finally {
    gate.resolve();
    await publication;
  }
  expect([...new Set(updates.map(({ phase }) => phase))]).toEqual([
    "reservation",
    "images",
    "videos",
    "documents",
    "inventory",
    "marker",
  ]);
  for (const phase of ["documents", "inventory"]) {
    const events = updates.filter((event) => event.phase === phase);
    const totalBytes = content.documents.reduce(
      (sum, file) => sum + gzipSync(file.bytes).length,
      0,
    );
    expect(events).toHaveLength(content.documents.length + 1);
    expect(events[0]).toMatchObject({ completed: 0, completedBytes: 0 });
    expect(events.at(-1)).toMatchObject({
      completed: content.documents.length,
      total: content.documents.length,
      completedBytes: totalBytes,
      totalBytes,
    });
  }
});

test("a failed upload suppresses progress from in-flight images and never completes", async () => {
  const directory = await fixture(33);
  const content = await preparedRelease(directory);
  const { store, objects } = memoryStore();
  const ready = deferred();
  const gate = deferred();
  const started: string[] = [];
  const updates: UploadProgress[] = [];
  store.verify = async (key) => {
    started.push(key);
    if (started.length === 32) ready.resolve();
    if (key === `images/${content.imageFiles[0].sha256}.webp`) {
      await ready.promise;
      throw new Error("Image verification failed");
    }
    await gate.promise;
  };
  const result = expect(
    publishValidatedContent(content, store, (p) => updates.push(p), date),
  ).rejects.toThrow("Image verification failed");
  try {
    await ready.promise;
    await setImmediate();
  } finally {
    gate.resolve();
    await result;
  }
  expect(started).toHaveLength(32);
  expect(updates).toMatchObject([{ phase: "reservation" }, { phase: "images", completed: 0 }]);
  expect(objects.has(`releases/${firstId}/_complete.json`)).toBe(false);
});

test("zero-image versions report finalization and completion without invalid totals", async () => {
  const updates: UploadProgress[] = [];
  await publishRelease(await fixture(0), memoryStore().store, (p) => updates.push(p));
  expect(updates.filter(({ phase }) => phase === "images")).toEqual([
    { phase: "images", total: 0, completed: 0, totalBytes: 0, completedBytes: 0 },
  ]);
  expect(updates.filter(({ phase }) => phase === "videos")).toEqual([
    { phase: "videos", total: 0, completed: 0, totalBytes: 0, completedBytes: 0 },
  ]);
  expect(updates.at(-1)?.phase).toBe("marker");
});

test("failure to verify the completion marker never reports successful publication", async () => {
  const directory = await fixture();
  const { store } = memoryStore();
  const verify = store.verify.bind(store);
  const updates: UploadProgress[] = [];
  store.verify = async (key, size, hash) => {
    if (key.endsWith("/_complete.json")) throw new Error("Completion verification failed");
    await verify(key, size, hash);
  };
  await expect(publishRelease(directory, store, (p) => updates.push(p))).rejects.toThrow(
    "Completion verification failed",
  );
  expect(updates.at(-1)?.phase).toBe("marker");
});

test("只重试已占用序号，r999 之后停止且不上传", async () => {
  const content = await preparedRelease(await fixture(0));
  const { store } = memoryStore();
  const reserve = vi.spyOn(store, "tryReserve").mockResolvedValue(false);
  const put = vi.spyOn(store, "put");
  await expect(publishValidatedContent(content, store, undefined, date)).rejects.toThrow(
    "序号已用尽",
  );
  expect(reserve).toHaveBeenCalledTimes(999);
  expect(reserve.mock.calls.at(-1)?.[0]).toBe(
    `releases/20261117-gtest-f${WEBSITE_RESOURCE_FORMAT_VERSION}-r999/_upload.json`,
  );
  expect(put).not.toHaveBeenCalled();
});

test("r999 可以发布，UTC 日期或来源版本变化后重新从 r001 开始", async () => {
  const content = await preparedRelease(await fixture(0));
  const { store } = memoryStore();
  const reserve = vi.spyOn(store, "tryReserve");
  for (let sequence = 1; sequence < 999; sequence++) reserve.mockResolvedValueOnce(false);
  expect((await publishValidatedContent(content, store, undefined, date)).release).toBe(
    `20261117-gtest-f${WEBSITE_RESOURCE_FORMAT_VERSION}-r999`,
  );
  expect(
    (await publishValidatedContent(content, store, undefined, new Date("2026-11-18T00:00:00Z")))
      .release,
  ).toBe(`20261118-gtest-f${WEBSITE_RESOURCE_FORMAT_VERSION}-r001`);
  content.manifest.source.gameVersion = "new";
  expect((await publishValidatedContent(content, store, undefined, date)).release).toBe(
    `20261117-gnew-f${WEBSITE_RESOURCE_FORMAT_VERSION}-r001`,
  );
});

test("不合法的来源版本在预留前失败", async () => {
  const content = await preparedRelease(await fixture(0));
  content.manifest.source.gameVersion = "../unsafe";
  const { store } = memoryStore();
  const reserve = vi.spyOn(store, "tryReserve");
  await expect(publishValidatedContent(content, store, undefined, date)).rejects.toThrow();
  expect(reserve).not.toHaveBeenCalled();
});

test("图片在验证后发生变化会停止上传并保留占号", async () => {
  const directory = await fixture();
  const content = await preparedRelease(directory);
  await writeFile(path.join(directory, imageKey), "changed");
  const { store, objects } = memoryStore();
  await expect(publishValidatedContent(content, store, undefined, date)).rejects.toMatchObject({
    release: firstId,
    phase: "upload",
    message: expect.stringContaining("发布期间媒体文件发生变化"),
  });
  expect([...objects.keys()]).toEqual([`releases/${firstId}/_upload.json`]);
});

test("本地视频通过校验后内容改变，即使大小相同也会在上传前失败", async () => {
  const content = await preparedVideoRelease();
  await writeFile(content.videoFiles[0].path, Buffer.alloc(videoBytes.length));
  const { store, objects } = memoryStore();
  await expect(publishValidatedContent(content, store, undefined, date)).rejects.toThrow(
    "发布期间媒体文件发生变化",
  );
  expect(objects.has(remoteVideoKey)).toBe(false);
  expect(objects.has(`${firstPrefix}_complete.json`)).toBe(false);
});
