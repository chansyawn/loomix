import {
  omnidexShardStarts,
  WEBSITE_RESOURCE_FORMAT_VERSION,
} from "@loomix/schema/website-resources";
import { SHARED_MEDIA_LAYOUT } from "@loomix/schema/release";
import { access, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";
import { afterEach, expect, test, vi } from "vite-plus/test";
import { validateWebsiteResources } from "@loomix/resources/website-resources";
import { writeFixture } from "../../../tools/resources/tests/fixture.ts";
import { PublicationError } from "@loomix/resources/release";
import { publishWebsiteResources } from "./resource-publication.ts";
import type { PublicationDependencies } from "./resource-publication.ts";

const views = {
  formatVersion: WEBSITE_RESOURCE_FORMAT_VERSION,
  locale: "zh-CN",
  gameVersion: "test",
  dataRevision: 1,
  resourceRevision: 1,
  omnidexShardStarts: omnidexShardStarts([]),
} as const;

const roots: string[] = [];
const firstId = `20261117-gtest-f${WEBSITE_RESOURCE_FORMAT_VERSION}-r001`;
const secondId = `20261117-gtest-f${WEBSITE_RESOURCE_FORMAT_VERSION}-r002`;
const oldBase = "https://assets.loomix.fun/releases/old/";
const original =
  JSON.stringify({ resourceBaseUrl: oldBase, manifestSha256: "a".repeat(64), ...views }) + "\n";

afterEach(async () => {
  vi.unstubAllEnvs();
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

function requestPath(input: Parameters<typeof fetch>[0]) {
  return new URL(input instanceof Request ? input.url : input).pathname;
}

async function fixture(publishedId = firstId, modified?: string) {
  const root = await mkdtemp(path.join(tmpdir(), "loomix-publication-"));
  roots.push(root);
  const directory = path.join(root, "resources/website");
  const local = await writeFixture(directory, 0);
  const release = await validateWebsiteResources(directory);
  const address = path.join(root, "apps/website/resource-address.json");
  await mkdir(path.dirname(address), { recursive: true });
  await writeFile(address, original);
  const objects = new Map<string, Uint8Array>();
  async function setBaseline() {
    const { manifestSha256, documents } = release;
    objects.set(
      "releases/old/resource-manifest.json",
      documents.find(({ key }) => key === "resource-manifest.json")!.bytes,
    );
    objects.set(
      "releases/old/_complete.json",
      Buffer.from(
        JSON.stringify({ release: "old", manifestSha256, storageLayout: SHARED_MEDIA_LAYOUT }),
      ),
    );
    const bound = JSON.stringify({ resourceBaseUrl: oldBase, manifestSha256, ...views }) + "\n";
    await writeFile(address, bound);
    return bound;
  }
  const publish = vi.fn<PublicationDependencies["publish"]>(async (content) => {
    const marker = {
      release: publishedId,
      manifestSha256: content.manifestSha256,
      storageLayout: SHARED_MEDIA_LAYOUT,
    } as const;
    const prefix = `releases/${publishedId}/`;
    for (const document of content.documents)
      objects.set(`${prefix}${document.key}`, document.bytes);
    objects.set(`${prefix}_complete.json`, Buffer.from(JSON.stringify(marker)));
    return {
      ...marker,
      uploadedImageCount: 0,
      reusedImageCount: 0,
      uploadedVideoCount: 0,
      reusedVideoCount: 0,
    };
  });
  const request = vi.fn<typeof fetch>(async (input, init) => {
    expect(new Headers(init?.headers).get("Origin")).toBe("https://loomix.fun");
    const bytes = objects.get(requestPath(input).slice(1));
    return new Response(bytes ? new Uint8Array(bytes) : "missing", {
      status: bytes ? 200 : 404,
      headers: {
        "access-control-allow-origin": "https://loomix.fun",
        "cache-control": "no-store",
        ...(modified &&
          requestPath(input).endsWith("/_complete.json") && { "last-modified": modified }),
      },
    });
  });
  const dependencies: PublicationDependencies = {
    publish,
    check: vi.fn(async () => {}),
    request,
    now: () => new Date("2026-11-17T06:30:00Z"),
    warn: vi.fn(),
  };
  return {
    root,
    directory,
    address,
    objects,
    setBaseline,
    dependencies,
    ...release,
    dataset: local.dataset,
    localManifest: local.manifest,
  };
}

test("清单摘要一致时复用已发布版本", async () => {
  const { root, address, dependencies, manifestSha256, setBaseline } = await fixture();
  const bound = await setBaseline();
  await writeFile(path.join(root, ".env"), "LOOMIX_DEV_RESOURCES=published");
  const result = await publishWebsiteResources(root, false, dependencies);
  expect(result).toMatchObject({
    releaseId: "old",
    manifestSha256,
    skipped: true,
    resourceAddressUpdated: false,
  });
  expect(dependencies.publish).not.toHaveBeenCalled();
  expect(dependencies.check).toHaveBeenCalledTimes(1);
  expect(dependencies.request).toHaveBeenCalledTimes(2);
  expect(await readFile(address, "utf8")).toBe(bound);
});

test("复用版本时只补齐完成标记时间，重复验收不改写绑定", async () => {
  const { root, address, dependencies, setBaseline } = await fixture(
    firstId,
    "Sun, 13 Dec 2026 15:25:58 GMT",
  );
  await setBaseline();
  const result = await publishWebsiteResources(root, false, dependencies);
  expect(result).toMatchObject({ skipped: true, resourceAddressUpdated: true });
  expect(JSON.parse(await readFile(address, "utf8")).publishedAt).toBe("2026-12-13T15:25:58.000Z");
  expect(await publishWebsiteResources(root, false, dependencies)).toMatchObject({
    resourceAddressUpdated: false,
  });
  expect(dependencies.publish).not.toHaveBeenCalled();
});

test("从旧格式绑定发布并切换到当前格式", async () => {
  const { root, address, dependencies } = await fixture();
  dependencies.jobs = 8;
  const phases: string[] = [];
  dependencies.onProgress = ({ phase }) => phases.push(phase);
  const previousFormatVersion = WEBSITE_RESOURCE_FORMAT_VERSION - 1;
  await writeFile(
    address,
    JSON.stringify({
      resourceBaseUrl: "https://assets.loomix.fun/releases/old/",
      ...views,
      manifestSha256: "a".repeat(64),
      formatVersion: previousFormatVersion,
      omnidexShardStarts: undefined,
    }),
  );
  await expect(publishWebsiteResources(root, false, dependencies)).resolves.toMatchObject({
    releaseId: firstId,
    skipped: false,
    resourceAddressUpdated: true,
  });
  expect(dependencies.publish).toHaveBeenCalledOnce();
  expect(vi.mocked(dependencies.publish).mock.calls[0][1]?.jobs).toBe(8);
  expect([...new Set(phases)]).toEqual(["prepare", "manifest", "views", "binding"]);
  expect(JSON.parse(await readFile(address, "utf8"))).toMatchObject(views);
});

test("绑定缺少摘要时在占号或联网前失败", async () => {
  const { root, address, dependencies } = await fixture();
  await writeFile(address, JSON.stringify({ resourceBaseUrl: oldBase, ...views }));
  await expect(publishWebsiteResources(root, false, dependencies)).rejects.toThrow(
    "manifestSha256",
  );
  expect(dependencies.publish).not.toHaveBeenCalled();
  expect(dependencies.request).not.toHaveBeenCalled();
});

test.each(["网络", "清单丢失", "清单损坏"])("比较基准%s时终止发布", async (failure) => {
  const { root, address, setBaseline, dependencies, objects } = await fixture();
  const bound = await setBaseline();
  if (failure === "网络") vi.mocked(dependencies.request).mockRejectedValue(new Error("网络失败"));
  if (failure === "清单丢失") objects.delete("releases/old/resource-manifest.json");
  if (failure === "清单损坏") objects.set("releases/old/resource-manifest.json", Buffer.from("{}"));
  await expect(publishWebsiteResources(root, false, dependencies)).rejects.toThrow();
  expect(dependencies.publish).not.toHaveBeenCalled();
  expect(await readFile(address, "utf8")).toBe(bound);
});

test("完整发布先校验本地资料再验收远程文件，最终指向实际占号的远程资源", async () => {
  const { root, address, objects, dependencies, dataset, manifestSha256 } = await fixture(secondId);
  await writeFile(path.join(root, ".env"), "LOOMIX_DEV_RESOURCES=published");
  const result = await publishWebsiteResources(root, false, dependencies);
  expect(result).toMatchObject({
    releaseId: secondId,
    resourceAddressUpdated: true,
    dryRun: false,
    uploadedVideoCount: 0,
    reusedVideoCount: 0,
  });
  expect(result).not.toHaveProperty("release");
  expect(
    vi
      .mocked(dependencies.request)
      .mock.calls.every(([input]) => requestPath(input).startsWith(`/releases/${secondId}/`)),
  ).toBe(true);
  expect(JSON.parse(await readFile(address, "utf8"))).toEqual({
    resourceBaseUrl: `https://assets.loomix.fun/releases/${secondId}/`,
    manifestSha256,
    ...views,
  });
  expect(dependencies.check).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ dataset }));
  expect(objects.has(`releases/${secondId}/zh-CN/catalog.json`)).toBe(false);
  expect(objects.has(`releases/${secondId}/zh-CN/dataset.json`)).toBe(true);
  expect(objects.has(`releases/${secondId}/image-index.json`)).toBe(true);
  expect(objects.has(`releases/${secondId}/video-inventory.json`)).toBe(true);
  expect(objects.has(`releases/${secondId}/_complete.json`)).toBe(true);
  await expect(access(path.join(root, "var/scratch/resources-publish.lock"))).rejects.toThrow();
  expect(await readdir(path.dirname(address))).toEqual(["resource-address.json"]);
});

test("dry-run 不初始化凭证、不联网、不创建锁或修改地址配置", async () => {
  const { root, address, dependencies } = await fixture();
  const result = await publishWebsiteResources(root, true, dependencies);
  expect(result).toMatchObject({
    releaseId: firstId,
    dryRun: true,
    reserved: false,
    videoFileCount: 0,
    resourceAddressUpdated: false,
  });
  expect(dependencies.check).toHaveBeenCalledTimes(1);
  expect(dependencies.publish).not.toHaveBeenCalled();
  expect(dependencies.request).not.toHaveBeenCalled();
  expect(await readFile(address, "utf8")).toBe(original);
  await expect(access(path.join(root, "var"))).rejects.toThrow();
});

test("旧格式资源在任何远程操作前失败，提示重新安装本地资源", async () => {
  const { root, directory, address, dependencies, localManifest } = await fixture();
  await writeFile(
    path.join(directory, "resource-manifest.json"),
    JSON.stringify({ ...localManifest, formatVersion: WEBSITE_RESOURCE_FORMAT_VERSION - 1 }),
  );
  await expect(publishWebsiteResources(root, false, dependencies)).rejects.toThrow(
    "请重新打包并安装本地资源",
  );
  expect(dependencies.publish).not.toHaveBeenCalled();
  expect(dependencies.request).not.toHaveBeenCalled();
  expect(await readFile(address, "utf8")).toBe(original);
});

test("本地网站检查失败时不占号，且释放发布锁", async () => {
  const { root, address, dependencies, objects } = await fixture();
  vi.mocked(dependencies.check).mockRejectedValue(new Error("本地契约错误"));
  await expect(publishWebsiteResources(root, false, dependencies)).rejects.toThrow("本地契约错误");
  expect(objects.size).toBe(0);
  expect(dependencies.publish).not.toHaveBeenCalled();
  expect(await readFile(address, "utf8")).toBe(original);
  await expect(access(path.join(root, "var/scratch/resources-publish.lock"))).rejects.toThrow();
});

test("上传失败时报告实际 ID 和地址且保留地址配置", async () => {
  const { root, address, dependencies } = await fixture();
  vi.mocked(dependencies.publish).mockRejectedValue(
    new PublicationError(firstId, "upload", new Error("上传失败")),
  );
  await expect(publishWebsiteResources(root, false, dependencies)).rejects.toThrow(
    `资源地址：https://assets.loomix.fun/releases/${firstId}/`,
  );
  expect(dependencies.request).not.toHaveBeenCalled();
  expect(await readFile(address, "utf8")).toBe(original);
});

test.each(["网络", "哈希", "派生文档"])(
  "远程%s失败后报告已发布版本及恢复路径，保留地址配置",
  async (failure) => {
    const { root, address, dependencies, objects } = await fixture();
    if (failure === "网络") {
      const request = dependencies.request;
      dependencies.request = (input, init) =>
        objects.has(`releases/${firstId}/_complete.json`)
          ? Promise.reject(new Error("网络失败"))
          : request(input, init);
    }
    if (failure === "派生文档") {
      const request = dependencies.request;
      dependencies.request = (input, init) => {
        if (objects.has(`releases/${firstId}/_complete.json`))
          objects.delete(`releases/${firstId}/zh-CN/omnidex/index.json`);
        return request(input, init);
      };
    }
    if (failure === "哈希") {
      const request = dependencies.request;
      dependencies.request = async (input, init) => {
        if (
          (input instanceof Request ? input.url : String(input)).endsWith(
            `/${firstId}/_complete.json`,
          )
        )
          objects.set(
            `releases/${firstId}/_complete.json`,
            Buffer.from(
              JSON.stringify({
                release: firstId,
                manifestSha256: "b".repeat(64),
                storageLayout: SHARED_MEDIA_LAYOUT,
              }),
            ),
          );
        return request(input, init);
      };
    }
    await expect(publishWebsiteResources(root, false, dependencies)).rejects.toThrow(
      `vp run resources verify --url https://assets.loomix.fun/releases/${firstId}/`,
    );
    expect(objects.has(`releases/${firstId}/_complete.json`)).toBe(true);
    expect(await readFile(address, "utf8")).toBe(original);
  },
);

test("检测到外部编辑后保留地址配置和已发布资源", async () => {
  const { root, address, dependencies, objects } = await fixture();
  const edited = '{"resourceBaseUrl":"https://assets.loomix.fun/releases/external/"}\n';
  const request = dependencies.request;
  dependencies.request = async (input, init) => {
    if (objects.has(`releases/${firstId}/_complete.json`)) await writeFile(address, edited);
    return request(input, init);
  };
  await expect(publishWebsiteResources(root, false, dependencies)).rejects.toThrow(
    "网站资源地址配置已变化",
  );
  expect(await readFile(address, "utf8")).toBe(edited);
  expect(objects.has(`releases/${firstId}/_complete.json`)).toBe(true);
  expect(await readdir(path.dirname(address))).toEqual(["resource-address.json"]);
});
