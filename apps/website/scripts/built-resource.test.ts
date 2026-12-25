import {
  omnidexShardStarts,
  WEBSITE_RESOURCE_FORMAT_VERSION,
  WEBSITE_RESOURCE_MANIFEST_FILE,
} from "@loomix/schema/website-resources";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, expect, test, vi } from "vite-plus/test";
import { sha256 } from "../../../tools/resources/src/files.ts";
import { validateWebsiteResources } from "@loomix/resources/website-resources";
import { writeFixture } from "../../../tools/resources/tests/fixture.ts";
import {
  builtResourceBindingFile,
  verifyBuiltResource,
  verifyLocalBuiltResource,
} from "./built-resource.ts";

const resourceBaseUrl = "https://assets.example.com/releases/current/";
const directories: string[] = [];

afterEach(async () => {
  await Promise.all(
    directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })),
  );
});

async function fixture() {
  const directory = await mkdtemp(path.join(tmpdir(), "loomix-built-resource-"));
  directories.push(directory);
  const file = pathToFileURL(path.join(directory, builtResourceBindingFile));
  await writeFixture(directory, 0);
  const release = await validateWebsiteResources(directory);
  const manifest = release.documents
    .find(({ key }) => key === WEBSITE_RESOURCE_MANIFEST_FILE)!
    .bytes.toString("utf8");
  const binding = {
    resourceBaseUrl,
    manifestSha256: release.manifestSha256,
    formatVersion: WEBSITE_RESOURCE_FORMAT_VERSION,
    locale: "zh-CN",
    gameVersion: "test",
    dataRevision: 1,
    resourceRevision: 1,
    omnidexShardStarts: omnidexShardStarts([]),
  } as const;
  await writeFile(file, JSON.stringify(binding));
  return { file, binding, manifest };
}

function remote(manifest: string, manifestSha256 = sha256(Buffer.from(manifest))) {
  return vi.fn<typeof fetch>(async (input) => {
    const url = new URL(input instanceof Request ? input.url : input);
    const headers = { "access-control-allow-origin": "https://loomix.fun" };
    if (url.pathname === "/releases/current/_complete.json") {
      return Response.json(
        { release: "current", manifestSha256, storageLayout: "shared-images-v1" },
        {
          headers: { ...headers, "cache-control": "no-store" },
        },
      );
    }
    if (url.pathname === `/releases/current/${WEBSITE_RESOURCE_MANIFEST_FILE}`) {
      return new Response(manifest, { headers });
    }
    throw new Error(`Unexpected request: ${url.href}`);
  });
}

test("本地核对只读取构建绑定，实际部署前核对完成标记和清单", async () => {
  const { file, manifest, binding } = await fixture();
  const request = remote(manifest);
  vi.stubGlobal("fetch", request);
  try {
    await expect(verifyLocalBuiltResource(file, binding)).resolves.toEqual(binding);
    expect(request).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
  }
  await expect(verifyBuiltResource(request, file, binding)).resolves.toEqual(binding);
  expect(request).toHaveBeenCalledTimes(2);
});

test.each([
  ["resourceBaseUrl", "https://assets.example.com/releases/expected/", "resourceBaseUrl"],
  ["locale", "en-US", "locale"],
  ["gameVersion", "other", "gameVersion"],
  ["resourceRevision", 2, "resourceRevision"],
  ["dataRevision", 2, "dataRevision"],
  ["publishedAt", "2026-12-12T00:00:00Z", "publishedAt"],
  ["manifestSha256", "a".repeat(64), "manifestSha256"],
  ["manifestSha256", undefined, "manifestSha256"],
  ["omnidexShardStarts", undefined, "omnidexShardStarts"],
  ["omnidexShardStarts", { ...omnidexShardStarts([]), ja: [1] }, "omnidexShardStarts"],
  ["formatVersion", WEBSITE_RESOURCE_FORMAT_VERSION - 1, "请发布当前格式的资源并更新绑定"],
])("构建绑定字段 %s 不匹配或非法时不请求远程资源", async (key, value, error) => {
  const { file, binding } = await fixture();
  const request = vi.fn<typeof fetch>();
  await writeFile(file, JSON.stringify({ ...binding, [key]: value }));
  await expect(verifyBuiltResource(request, file, binding)).rejects.toThrow(error);
  expect(request).not.toHaveBeenCalled();
});

test("构建与配置一致时仍须从远程清单复核各语言分片索引", async () => {
  const { file, manifest, binding } = await fixture();
  const expected = {
    ...binding,
    omnidexShardStarts: { ...binding.omnidexShardStarts, en: [10] },
  };
  await writeFile(file, JSON.stringify(expected));
  await expect(verifyBuiltResource(remote(manifest), file, expected)).rejects.toThrow(
    "万象收藏分片索引不一致",
  );
});

test("拒绝同一 URL 上与已绑定摘要不符的完成标记", async () => {
  const { file, manifest, binding } = await fixture();
  const request = remote(manifest, "a".repeat(64));
  await expect(verifyBuiltResource(request, file, binding)).rejects.toThrow("expected binding");
  expect(request).toHaveBeenCalledOnce();
});

test("拒绝与完成标记哈希不符的远程清单字节", async () => {
  const { file, manifest, binding } = await fixture();
  const request = remote(`${manifest}\n`, binding.manifestSha256);
  await expect(verifyBuiltResource(request, file, binding)).rejects.toThrow(
    "manifest SHA-256 mismatch",
  );
});

test.each([
  [{ formatVersion: WEBSITE_RESOURCE_FORMAT_VERSION - 1 }, "formatVersion"],
  [{ formatVersion: WEBSITE_RESOURCE_FORMAT_VERSION + 1 }, "formatVersion"],
  [{ source: { gameVersion: "other" } }, "游戏版本不一致"],
  [{ source: { dataRevision: 2 } }, "修订号不一致"],
  [{ source: { resourceRevision: 2 } }, "修订号不一致"],
] as const)("拒绝与构建不一致的清单 %j", async (patch, error) => {
  const { file, manifest, binding } = await fixture();
  const parsed = JSON.parse(manifest);
  const changed = JSON.stringify({
    ...parsed,
    ...patch,
    source: { ...parsed.source, ...("source" in patch ? patch.source : {}) },
  });
  const expected = { ...binding, manifestSha256: sha256(Buffer.from(changed)) };
  await writeFile(file, JSON.stringify(expected));
  await expect(verifyBuiltResource(remote(changed), file, expected)).rejects.toThrow(error);
});
