import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, expect, test } from "vite-plus/test";
import {
  websiteViewLocales,
  WEBSITE_RESOURCE_FORMAT_VERSION,
} from "@loomix/schema/website-resources";
import { loadWebsiteResources, validateWebsiteResources } from "../src/website-resources.ts";
import { writeDocuments, writeFixture } from "./fixture.ts";
import { readWebsiteDocuments } from "../src/load.ts";
import { sha256 } from "../src/files.ts";

let directory: string | undefined;

async function createFixture(): Promise<string> {
  const value = await mkdtemp(path.join(os.tmpdir(), "loomix-load-"));
  directory = value;
  return value;
}

afterEach(async () => {
  if (directory) await rm(directory, { recursive: true, force: true });
  directory = undefined;
});

test("读取已安装的网站资源，无需图片字节", async () => {
  const value = await createFixture();
  await writeFixture(value);
  const { manifest, dataset, imageIndex, byLocale } = await loadWebsiteResources(value);
  expect(manifest.formatVersion).toBe(WEBSITE_RESOURCE_FORMAT_VERSION);
  expect([...byLocale.values()].map(({ dataset }) => dataset.context.locale)).toEqual(
    websiteViewLocales,
  );
  expect(dataset.catalog.items).toHaveLength(1);
  expect(imageIndex.images).toHaveLength(1);
});

test("清单缺少任一语言时拒绝加载", async () => {
  const value = await createFixture();
  const { manifest } = await writeFixture(value);
  const { ja: _ja, ...languages } = manifest.languages;
  await writeFile(
    path.join(value, "resource-manifest.json"),
    JSON.stringify({ ...manifest, languages }),
  );
  await expect(loadWebsiteResources(value)).rejects.toThrow();
});

test.each(["dataset", "searchIndex"] as const)(
  "日语 %s 摘要正确但内容错配时拒绝加载",
  async (kind) => {
    const value = await createFixture();
    const { manifest } = await writeFixture(value);
    const key = kind === "dataset" ? "ja/dataset.json" : "ja/search-index.json";
    const bytes =
      kind === "dataset" ? await readFile(path.join(value, "en/dataset.json")) : Buffer.from("[]");
    manifest.languages.ja[kind] = { bytes: bytes.length, sha256: sha256(bytes) };
    await expect(
      readWebsiteDocuments(manifest, async (file) =>
        file === key ? bytes : readFile(path.join(value, file)),
      ),
    ).rejects.toThrow(
      kind === "dataset" ? "数据集语言不符：ja" : "Search index does not match dataset",
    );
  },
);

test("拒绝被篡改的全量资料", async () => {
  const value = await createFixture();
  await writeFixture(value);
  await writeFile(path.join(value, "zh-CN/dataset.json"), "{}");
  await expect(loadWebsiteResources(value)).rejects.toThrow(
    "Document SHA-256 or size mismatch: zh-CN/dataset.json",
  );
});

test("缺少网站资源清单时提示安装本地资源", async () => {
  const value = await createFixture();
  await expect(loadWebsiteResources(value)).rejects.toThrow("未找到本地网站资源清单");
  await expect(validateWebsiteResources(value)).rejects.toThrow("未找到本地网站资源清单");
});

test("缺少清单声明的文档时提示重新安装", async () => {
  const value = await createFixture();
  await writeFixture(value);
  await rm(path.join(value, "zh-CN/dataset.json"));
  await expect(loadWebsiteResources(value)).rejects.toThrow(
    "本地网站资源缺少文档：zh-CN/dataset.json",
  );
});

test("即使摘要和搜索都正确，跨语言交换、删减或换掉同文来源 ID 也会被拒绝", async () => {
  const value = await createFixture();
  const { dataset, imageIndex } = await writeFixture(value);
  const item = dataset.catalog.items[0]!;
  if (item.kind === "reference") throw new Error("测试需使用正式物品");
  item.acquisitionHints = [
    { sourceId: 105, label: "赶海" },
    { sourceId: 113, label: "海岸区域捕获" },
  ];
  const manifest = await writeDocuments(value, dataset, imageIndex);
  const label = "Ricerca sulla spiaggia";
  function read(ids: number[], missing?: number) {
    const bytes = Buffer.from(
      JSON.stringify({
        ...dataset,
        context: { ...dataset.context, locale: "it" },
        catalog: {
          ...dataset.catalog,
          items: [
            {
              ...item,
              acquisitionHints: ids.map((sourceId) => ({
                sourceId,
                label: missing === sourceId ? null : label,
              })),
            },
          ],
        },
      }),
    );
    manifest.languages.it.dataset = { bytes: bytes.length, sha256: sha256(bytes) };
    return readWebsiteDocuments(manifest, async (file) =>
      file === "it/dataset.json" ? bytes : readFile(path.join(value, file)),
    );
  }
  await expect(read([105, 113], 113)).rejects.toThrow(
    "获取提示缺少译文：it/catalog.items/1/acquisitionHints/113",
  );
  const { resources } = await read([105, 113]);
  expect(resources.byLocale.get("it")!.dataset.catalog.items[0]).toMatchObject({
    acquisitionHints: [
      { sourceId: 105, label },
      { sourceId: 113, label },
    ],
  });
  for (const ids of [[113, 105], [105], [105, 114]])
    await expect(read(ids)).rejects.toThrow("获取提示身份或顺序不符：it/catalog.items/1");
});
