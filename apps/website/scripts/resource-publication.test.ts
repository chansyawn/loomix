import { access, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";
import { afterEach, expect, test, vi } from "vite-plus/test";
import { WEBSITE_FORMAT_VERSION } from "@loomix/schema/website-resources";
import { writeFixture } from "../../../tools/resources/tests/fixture.ts";
import { PublicationError } from "@loomix/resources/release";
import { publishWebsiteResources } from "./resource-publication.ts";
import type { PublicationDependencies } from "./resource-publication.ts";

const roots: string[] = [];
const firstId = `20261117-gtest-f${WEBSITE_FORMAT_VERSION}-r001`;
const secondId = `20261117-gtest-f${WEBSITE_FORMAT_VERSION}-r002`;
const original = '{"resourceBaseUrl":"https://assets.loomix.fun/releases/old/"}\n';

afterEach(async () => {
  vi.unstubAllEnvs();
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function fixture(publishedId = firstId) {
  const root = await mkdtemp(path.join(tmpdir(), "loomix-publication-"));
  roots.push(root);
  const directory = path.join(root, "resources/website");
  const release = await writeFixture(directory, 0);
  const address = path.join(root, "apps/website/resource-address.json");
  await mkdir(path.dirname(address), { recursive: true });
  await writeFile(address, original);
  const objects = new Map<string, Uint8Array>();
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
    request,
    now: () => new Date("2026-11-17T06:30:00Z"),
    warn: vi.fn(),
  };
  return { root, directory, address, objects, dependencies, ...release };
}

test("完整发布经过本地校验和公网复核，最终指向实际占号的远程资源", async () => {
  const { root, address, objects, dependencies, manifest } = await fixture(secondId);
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
  });
  expect(dependencies.request).toHaveBeenCalledTimes(manifest.files.length + 2);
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
  expect(dependencies.publish).not.toHaveBeenCalled();
  expect(dependencies.request).not.toHaveBeenCalled();
  expect(await readFile(address, "utf8")).toBe(original);
  await expect(access(path.join(root, "var"))).rejects.toThrow();
});

test("旧格式资源在任何远程操作前失败，提示重新安装本地资源", async () => {
  const { root, directory, address, dependencies, manifest } = await fixture();
  await writeFile(
    path.join(directory, "resource-manifest.json"),
    JSON.stringify({ ...manifest, formatVersion: WEBSITE_FORMAT_VERSION - 1 }),
  );
  await expect(publishWebsiteResources(root, false, dependencies)).rejects.toThrow(
    "请重新提取、打包、验证并安装本地资源",
  );
  expect(dependencies.publish).not.toHaveBeenCalled();
  expect(dependencies.request).not.toHaveBeenCalled();
  expect(await readFile(address, "utf8")).toBe(original);
});

test("本地网站检查失败时不占号，且释放发布锁", async () => {
  const { root, directory, address, dependencies, objects } = await fixture();
  await writeFile(path.join(directory, "zh-CN/lists/furniture.json"), "{}");
  await expect(publishWebsiteResources(root, false, dependencies)).rejects.toThrow(
    "Document SHA-256 or size mismatch",
  );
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

test.each(["网络", "哈希", "页面缺失"])(
  "远程%s失败后报告已发布版本及恢复路径，保留地址配置",
  async (failure) => {
    const { root, address, dependencies, objects } = await fixture();
    if (failure === "网络")
      vi.mocked(dependencies.request).mockRejectedValue(new Error("网络失败"));
    if (failure === "页面缺失") {
      const request = dependencies.request;
      dependencies.request = async (input, init) =>
        (input instanceof Request ? input.url : String(input)).endsWith("/tools/flowers.json")
          ? new Response(null, { status: 404 })
          : request(input, init);
    }
    if (failure === "哈希") {
      const request = dependencies.request;
      dependencies.request = async (input, init) => {
        if ((input instanceof Request ? input.url : String(input)).endsWith("_complete.json"))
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
    if ((input instanceof Request ? input.url : String(input)).endsWith("/_complete.json"))
      await writeFile(address, edited);
    return request(input, init);
  };
  await expect(publishWebsiteResources(root, false, dependencies)).rejects.toThrow(
    "网站资源地址配置已变化",
  );
  expect(await readFile(address, "utf8")).toBe(edited);
  expect(objects.has(`releases/${firstId}/_complete.json`)).toBe(true);
  expect(await readdir(path.dirname(address))).toEqual(["resource-address.json"]);
});
