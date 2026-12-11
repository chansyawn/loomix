import { WEBSITE_VIEW_FORMAT_VERSION } from "@loomix/schema/website-resources";
import { access, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";
import { createHash } from "node:crypto";
import { afterEach, expect, test, vi } from "vite-plus/test";
import { DATASET_FORMAT_VERSION } from "@loomix/schema/common";
import { prepareWebsiteRelease } from "@loomix/resources/release";
import { validateWebsiteResources } from "@loomix/resources/website-resources";
import { writeDerivedFixture } from "../../../tools/resources/tests/fixture.ts";
import { PublicationError } from "@loomix/resources/release";
import { publishWebsiteResources } from "./resource-publication.ts";
import type { PublicationDependencies } from "./resource-publication.ts";

const views = {
  formatVersion: WEBSITE_VIEW_FORMAT_VERSION,
  locale: "zh-CN",
  gameVersion: "test",
} as const;

const roots: string[] = [];
const firstId = `20261117-gtest-f${DATASET_FORMAT_VERSION}-r001`;
const secondId = `20261117-gtest-f${DATASET_FORMAT_VERSION}-r002`;
const original =
  JSON.stringify({ resourceBaseUrl: "https://assets.loomix.fun/releases/old/", views }) + "\n";

afterEach(async () => {
  vi.unstubAllEnvs();
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function fixture(publishedId = firstId) {
  const root = await mkdtemp(path.join(tmpdir(), "loomix-publication-"));
  roots.push(root);
  const directory = path.join(root, "resources/website");
  const local = await writeDerivedFixture(directory);
  const release = prepareWebsiteRelease(await validateWebsiteResources(directory));
  const address = path.join(root, "apps/website/resource-address.json");
  await mkdir(path.dirname(address), { recursive: true });
  await writeFile(address, original);
  const objects = new Map<string, Uint8Array>();
  function setBaseline(manifest: unknown) {
    const bytes = Buffer.from(JSON.stringify(manifest));
    const manifestSha256 = createHash("sha256").update(bytes).digest("hex");
    objects.set("releases/old/resource-manifest.json", bytes);
    objects.set(
      "releases/old/_complete.json",
      Buffer.from(
        JSON.stringify({
          release: "old",
          manifestSha256,
          storageLayout: "shared-images-v1",
        }),
      ),
    );
    return manifestSha256;
  }
  const publish = vi.fn<PublicationDependencies["publish"]>(async (content) => {
    const marker = {
      release: publishedId,
      manifestSha256: content.manifestSha256,
      storageLayout: "shared-images-v1",
    } as const;
    const prefix = `releases/${publishedId}/`;
    for (const document of content.documents)
      objects.set(`${prefix}${document.key}`, document.bytes);
    objects.set(`${prefix}_complete.json`, Buffer.from(JSON.stringify(marker)));
    return { ...marker, uploadedImageCount: 0, reusedImageCount: 0 };
  });
  const request = vi.fn<typeof fetch>(async (input, init) => {
    expect(new Headers(init?.headers).get("Origin")).toBe("https://loomix.fun");
    const url = input instanceof Request ? input.url : String(input);
    const bytes = objects.get(new URL(url).pathname.slice(1));
    return new Response(bytes ? new Uint8Array(bytes) : "missing", {
      status: bytes ? 200 : 404,
      headers: {
        "access-control-allow-origin": "https://loomix.fun",
        "cache-control": "no-store",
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

test("仅修订、资料集和清单顺序变化时复用已发布版本", async () => {
  const { root, address, dependencies, manifest, setBaseline } = await fixture();
  const manifestSha256 = setBaseline({
    ...manifest,
    datasetId: "b".repeat(64),
    source: { ...manifest.source, dataRevision: manifest.source.dataRevision + 1 },
    views: { ...manifest.views, files: [...manifest.views.files].reverse() },
  });
  vi.stubEnv("VITE_RESOURCE_BASE_URL", "https://unrelated.example/releases/override/");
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
  expect(await readFile(address, "utf8")).toBe(original);
});

test("旧清单即使已包含同样的派生资料，也会占新号发布公开版本", async () => {
  const { root, localManifest, setBaseline, dependencies } = await fixture();
  setBaseline(localManifest);
  await expect(publishWebsiteResources(root, false, dependencies)).resolves.toMatchObject({
    releaseId: firstId,
    skipped: false,
  });
  expect(dependencies.publish).toHaveBeenCalledOnce();
});

test("旧派生格式的绑定可通过发布更新到当前格式", async () => {
  const { root, address, manifest, setBaseline, dependencies } = await fixture();
  const previousFormatVersion = WEBSITE_VIEW_FORMAT_VERSION - 1;
  await writeFile(
    address,
    JSON.stringify({
      resourceBaseUrl: "https://assets.loomix.fun/releases/old/",
      views: { ...views, formatVersion: previousFormatVersion },
    }),
  );
  setBaseline({
    ...manifest,
    views: {
      ...manifest.views,
      formatVersion: previousFormatVersion,
      files: [{ ...manifest.views.files[0], path: "zh-CN/topics/flowers.json" }],
    },
  });
  await expect(publishWebsiteResources(root, false, dependencies)).resolves.toMatchObject({
    releaseId: firstId,
    skipped: false,
    resourceAddressUpdated: true,
  });
  expect(dependencies.publish).toHaveBeenCalledOnce();
  expect(JSON.parse(await readFile(address, "utf8"))).toMatchObject({ views });
});

test.each(["view", "search-index", "formatVersion", "locale"])(
  "%s 变化时仍发布",
  async (change) => {
    const { root, manifest, setBaseline, dependencies } = await fixture();
    if (change === "formatVersion")
      setBaseline({ ...manifest, formatVersion: DATASET_FORMAT_VERSION - 1 });
    else if (change === "locale")
      setBaseline({
        ...manifest,
        locale: "en-US",
        views: {
          ...manifest.views,
          files: manifest.views.files.map((file) => ({
            ...file,
            path: file.path.replace("zh-CN/", "en-US/"),
          })),
        },
      });
    else if (change === "search-index")
      setBaseline({
        ...manifest,
        searchIndex: { ...manifest.searchIndex, sha256: "b".repeat(64) },
      });
    else
      setBaseline({
        ...manifest,
        views: {
          ...manifest.views,
          files: manifest.views.files.map((file, i) =>
            i ? file : { ...file, sha256: "b".repeat(64) },
          ),
        },
      });
    const result = await publishWebsiteResources(root, false, dependencies);
    expect(result).toMatchObject({
      releaseId: firstId,
      skipped: false,
      resourceAddressUpdated: true,
    });
    expect(dependencies.publish).toHaveBeenCalledOnce();
  },
);

test.each(["网络", "清单丢失", "清单损坏"])("比较基准%s时终止发布", async (failure) => {
  const { root, manifest, address, setBaseline, dependencies, objects } = await fixture();
  setBaseline(manifest);
  if (failure === "网络") vi.mocked(dependencies.request).mockRejectedValue(new Error("网络失败"));
  if (failure === "清单丢失") objects.delete("releases/old/resource-manifest.json");
  if (failure === "清单损坏") objects.set("releases/old/resource-manifest.json", Buffer.from("{}"));
  await expect(publishWebsiteResources(root, false, dependencies)).rejects.toThrow();
  expect(dependencies.publish).not.toHaveBeenCalled();
  expect(await readFile(address, "utf8")).toBe(original);
});

test("完整发布先校验本地资料再验收远程文件，最终指向实际占号的远程资源", async () => {
  const { root, address, objects, dependencies, dataset } = await fixture(secondId);
  vi.stubEnv("VITE_RESOURCE_BASE_URL", "https://unrelated.example/releases/override/");
  const result = await publishWebsiteResources(root, false, dependencies);
  expect(result).toMatchObject({
    releaseId: secondId,
    resourceAddressUpdated: true,
    dryRun: false,
  });
  expect(result).not.toHaveProperty("release");
  expect(JSON.parse(await readFile(address, "utf8"))).toEqual({
    resourceBaseUrl: `https://assets.loomix.fun/releases/${secondId}/`,
    views,
  });
  expect(dependencies.check).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ dataset }));
  expect(objects.has(`releases/${secondId}/zh-CN/catalog.json`)).toBe(false);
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
    JSON.stringify({ ...localManifest, formatVersion: DATASET_FORMAT_VERSION - 1 }),
  );
  await expect(publishWebsiteResources(root, false, dependencies)).rejects.toThrow(
    "请重新提取、打包、验证并安装本地资源",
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
  expect(dependencies.request).toHaveBeenCalledTimes(1);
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
          objects.delete(`releases/${firstId}/zh-CN/lists/catalog.json`);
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
                storageLayout: "shared-images-v1",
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
