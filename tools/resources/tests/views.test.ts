import {
  isDetailViewPath,
  isViewPath,
  viewFile,
  websiteViewPaths,
  websiteViewLocales,
  WEBSITE_RESOURCE_FORMAT_VERSION,
  type WebsiteResources,
} from "@loomix/schema/website-resources";
import { expect, test } from "vite-plus/test";
import { material } from "../../../packages/schema/tests/fixture.ts";
import { sha256 } from "../src/files.ts";
import { createViewVerifier, verifyViewInventory } from "../src/views.ts";
import { emptyWebsiteResources } from "./fixture.ts";

const detailPath = "zh-CN/omnidex/details/1.json";
const inventory = Buffer.from("[]");

test("详情按功能归档，只接受已登记的类别和正整数 ID", () => {
  for (const feature of ["omnidex", "neighbors", "islets", "vignettes"]) {
    expect(isDetailViewPath(`${feature}/details/1`)).toBe(true);
    expect(isViewPath(`${feature}/details/01`)).toBe(false);
    expect(isViewPath(`${feature}/details/9007199254740992`)).toBe(false);
  }
  for (const view of ["omnidex/index", "clothing/appearances", "fertilizer/index"]) {
    expect(isViewPath(view)).toBe(true);
    expect(isDetailViewPath(view)).toBe(false);
  }
  for (const view of ["lists/catalog", "details/catalog/1", "starsea/details/1", "tools/flowers"])
    expect(isViewPath(view)).toBe(false);
});

function detailBytes(id: number, formatVersion = WEBSITE_RESOURCE_FORMAT_VERSION) {
  const record = { id, name: "材料" };
  return Buffer.from(
    JSON.stringify({
      formatVersion,
      locale: "zh-CN",
      viewPath: "omnidex/details/1",
      images: [],
      data: {
        id,
        entry: { ...record, record },
        model: { category: "miscellaneous", detail: {}, navigation: [] },
        overview: { memberships: [], hasUnconfirmedMembership: false },
      },
    }),
  );
}

function fixture(detail: Buffer) {
  const { dataset, imageIndex } = emptyWebsiteResources();
  dataset.catalog.items.push(material(1));
  const language = {
    dataset: { bytes: inventory.length, sha256: sha256(inventory) },
    searchIndex: { bytes: inventory.length, sha256: sha256(inventory) },
  };
  const files = websiteViewLocales.flatMap((locale) =>
    websiteViewPaths(dataset).map((kind) => {
      const path = viewFile(locale, kind);
      const bytes = path === detailPath ? detail : Buffer.from("{}");
      return { path, bytes: bytes.length, sha256: sha256(bytes) };
    }),
  );
  const views: WebsiteResources["manifest"]["views"] = {
    files,
    imageInventory: { bytes: inventory.length, sha256: sha256(inventory) },
  };
  const resources: WebsiteResources = {
    dataset,
    imageIndex,
    searchIndex: [],
    manifest: {
      ...dataset.context,
      locale: "zh-CN",
      formatVersion: WEBSITE_RESOURCE_FORMAT_VERSION,
      source: dataset.source,
      imageIndex: views.imageInventory,
      languages: { "zh-CN": language, "zh-Hant": language, en: language, ja: language },
      views,
    },
  };
  return { resources, views, file: files.find(({ path }) => path === detailPath)! };
}

test("清单必须声明每个可访问详情", () => {
  const { resources, views } = fixture(detailBytes(1));
  expect(() => verifyViewInventory(resources)).not.toThrow();
  views.files = views.files.filter(({ path }) => path !== detailPath);
  expect(() => verifyViewInventory(resources)).toThrow(`缺少网站资料文档：${detailPath}`);
});

test.each([
  WEBSITE_RESOURCE_FORMAT_VERSION - 2,
  WEBSITE_RESOURCE_FORMAT_VERSION - 1,
  WEBSITE_RESOURCE_FORMAT_VERSION + 1,
])("拒绝格式为 f%s 的详情文档，即使文件哈希正确", (formatVersion) => {
  const bytes = detailBytes(1, formatVersion);
  const { resources, file } = fixture(bytes);
  expect(() => createViewVerifier(resources, inventory).verify(file, bytes)).toThrow(
    "formatVersion",
  );
});

test("字节长度相同的详情内容仍须通过哈希校验", () => {
  const original = detailBytes(1);
  const changed = detailBytes(2);
  const { resources, file } = fixture(original);
  const verifier = createViewVerifier(resources, inventory);
  expect(changed.length).toBe(original.length);
  expect(() => verifier.verify(file, original)).not.toThrow();
  expect(() => verifier.verify(file, changed)).toThrow("网站资料文档校验失败");
});

test("详情正文 ID 必须与路径一致，即使哈希正确", () => {
  const wrong = detailBytes(2);
  const { resources, file } = fixture(wrong);
  const verifier = createViewVerifier(resources, inventory);
  expect(() => verifier.verify(file, wrong)).toThrow("网站详情的条目 ID 不符");
});

test("日语详情不能使用其他语言的文档，即使哈希正确", () => {
  const bytes = detailBytes(1);
  const { resources, file } = fixture(bytes);
  const wrongLocale = { ...file, path: "ja/omnidex/details/1.json" };
  expect(() => createViewVerifier(resources, inventory).verify(wrongLocale, bytes)).toThrow(
    "网站资料的路径或语言不符",
  );
});
