import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, expect, test } from "vite-plus/test";
import { WEBSITE_FORMAT_VERSION } from "@loomix/schema/website-resources";
import { validateWebsiteResources } from "../src/website-resources.ts";
import { writeFixture } from "./fixture.ts";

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

test("读取并校验已安装的网站资源", async () => {
  const value = await createFixture();
  await writeFixture(value);
  const { manifest, imageFiles } = await validateWebsiteResources(value);
  expect(manifest.formatVersion).toBe(WEBSITE_FORMAT_VERSION);
  expect(imageFiles).toHaveLength(1);
});

test("拒绝被篡改的星海文档", async () => {
  const value = await createFixture();
  await writeFixture(value);
  await writeFile(path.join(value, "zh-CN/lists/starsea.json"), "{}");
  await expect(validateWebsiteResources(value)).rejects.toThrow(
    "Document SHA-256 or size mismatch: zh-CN/lists/starsea.json",
  );
});

test("缺少网站资源清单时提示安装本地资源", async () => {
  const value = await createFixture();
  await expect(validateWebsiteResources(value)).rejects.toThrow("未找到本地网站资源清单");
});

test("缺少清单声明的文档时提示重新安装", async () => {
  const value = await createFixture();
  await writeFixture(value);
  await rm(path.join(value, "zh-CN/lists/catalog.json"));
  await expect(validateWebsiteResources(value)).rejects.toThrow("ENOENT");
});
