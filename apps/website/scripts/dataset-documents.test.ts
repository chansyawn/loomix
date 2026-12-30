import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vite-plus/test";
import { writeFixture } from "../../../tools/resources/tests/fixture.ts";
import { datasetDocuments } from "./dataset-documents.ts";

test("资料说明保留两种修订号，按需显示发布日期并使用稳定下载链接", async ({ onTestFinished }) => {
  const directory = await mkdtemp(join(tmpdir(), "loomix-guide-"));
  onTestFinished(() => rm(directory, { recursive: true, force: true }));
  const { manifest } = await writeFixture(directory);
  manifest.source = { ...manifest.source, dataRevision: 123, resourceRevision: 456 };
  const base = "https://example.org/release/";
  const publishedAt = "2026-01-02T03:04:05.000Z";
  const documents = datasetDocuments(manifest, base, publishedAt);
  const guide = documents.get("/README.md")!;
  expect(guide).toContain("- Data revision: 123\n- Resource revision: 456\n");
  expect(guide).toContain("- Published: 2026-01-02\n");
  expect(guide).toContain("[简体中文](https://loomix.fun/datasets/zh-hans.json)");
  expect(guide).not.toContain(base);
  expect(documents.get("/datasets.json")).toContain(publishedAt);
  const schema = JSON.parse(documents.get("/datasets/schema.json")!);
  expect(schema).toHaveProperty(
    "properties.themeSeasons.items.properties.calendar.anyOf.0.properties.periods.description",
    expect.stringContaining("UTC offset"),
  );
  expect(schema).toHaveProperty(
    "properties.catalog.properties.collections.items.properties.acquisitionHints.anyOf.0.items.properties.sourceId.description",
    expect.stringContaining("shared across languages"),
  );
  expect(guide).toContain("`sourceId`");
  expect(documents.get("/datasets.json")).toContain(base);
  expect(datasetDocuments(manifest, base).get("/README.md")).not.toContain("Published:");
});
