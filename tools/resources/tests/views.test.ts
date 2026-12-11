import {
  viewFile,
  websiteViewPaths,
  WEBSITE_RESOURCE_FORMAT_VERSION,
  type WebsiteResources,
} from "@loomix/schema/website-resources";
import { expect, test } from "vite-plus/test";
import { material } from "../../../packages/schema/tests/fixture.ts";
import { sha256 } from "../src/files.ts";
import { createViewVerifier, verifyViewInventory } from "../src/views.ts";
import { emptyWebsiteResources } from "./fixture.ts";

const detailPath = "zh-CN/details/catalog/1.json";
const inventory = Buffer.from("[]");

function detailBytes(
  id: number,
  formatVersion: WebsiteResources["manifest"]["formatVersion"] = WEBSITE_RESOURCE_FORMAT_VERSION,
) {
  const record = { id, name: "材料" };
  return Buffer.from(
    JSON.stringify({
      formatVersion,
      locale: "zh-CN",
      viewPath: "details/catalog/1",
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
  const { locale } = dataset.context;
  const files = websiteViewPaths(dataset).map((kind) => {
    const path = viewFile(locale, kind);
    const bytes = path === detailPath ? detail : Buffer.from("{}");
    return { path, bytes: bytes.length, sha256: sha256(bytes) };
  });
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
      formatVersion: WEBSITE_RESOURCE_FORMAT_VERSION,
      source: dataset.source,
      dataset: views.imageInventory,
      imageIndex: views.imageInventory,
      searchIndex: views.imageInventory,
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

test("f48 的详情仍可验收，文档与清单必须使用同一格式", () => {
  const bytes = detailBytes(1, 48);
  const { resources, file } = fixture(bytes);
  expect(() => createViewVerifier(resources, inventory).verify(file, bytes)).toThrow(
    "格式版本不符",
  );
  resources.manifest.formatVersion = 48;
  expect(() => createViewVerifier(resources, inventory).verify(file, bytes)).not.toThrow();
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
