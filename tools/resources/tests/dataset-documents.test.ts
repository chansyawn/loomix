import { expect, test } from "vite-plus/test";
import { DATASET_FORMAT_VERSION } from "@loomix/schema/common";
import { datasetJsonSchema } from "@loomix/schema/dataset/json-schema";
import { buildDatasetDocuments, renderGuide } from "../src/dataset-documents.ts";

test("用资料来源和下载地址独立生成英文指南、索引和完整的公开结构", () => {
  const origin = "https://example.org";
  const source = {
    gameVersion: "1.0.0",
    dataRevision: 123,
    resourceRevision: 456,
    manifestId: "77",
  };
  const entry = {
    locale: "en",
    url: origin + "/en.json",
    versionUrl: origin + "/release/en/dataset.json",
    bytes: 123,
    sha256: "a".repeat(64),
  };
  const schemaUrl = origin + "/format.json";
  const { guide, index, schema } = buildDatasetDocuments({
    source,
    origin,
    indexUrl: origin + "/index.json",
    guideUrl: origin + "/guide.md",
    schemaUrl,
    downloads: [{ ...entry, languageName: "English" }],
  });
  expect(JSON.parse(index)).toMatchObject({
    datasetFormatVersion: DATASET_FORMAT_VERSION,
    schemaUrl,
    datasets: [entry],
  });
  expect(JSON.parse(index).datasets).toEqual([entry]);
  expect(JSON.parse(schema)).toEqual({
    ...datasetJsonSchema(),
    $id: schemaUrl,
    title: "Loomix Dataset",
    description: "Multilingual game data for Petit Planet.",
  });
  expect(guide).toContain(`[English](${entry.url})`);
  expect(guide).toContain(`[JSON Schema](${schemaUrl})`);
  expect(guide).toContain("player reports");
  expect(guide).toContain("[Gamerch](");
  expect(guide).toContain("[ぷちぷら図鑑](");
  expect(guide).toContain("displayNameSupplemented");
  expect(guide).toContain("strictly below");
  expect(guide).toContain("currencyFromText");
  expect(guide).toContain("hairDyeing.flowerCosts");
  expect(guide).toContain("pairTags");
  expect(guide).toContain(`[Website](${origin}/)`);
  expect(guide).toContain(`[Sitemap](${origin}/sitemap.xml)`);
  expect(guide).not.toContain("loomix.fun");
});

test("资料说明模板拒绝未知、遗漏或未解析的占位符", () => {
  expect(() => renderGuide("{{unknown}}", {})).toThrow("未知占位符");
  expect(() => renderGuide("", { downloads: "" })).toThrow("缺少占位符");
  expect(() => renderGuide("{{bad key}}", {})).toThrow("占位符格式错误");
});
