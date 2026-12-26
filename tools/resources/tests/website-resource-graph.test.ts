import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, expect, test } from "vite-plus/test";
import { validateWebsiteResources } from "../src/website-resources.ts";
import { writeFixture, writeDocuments, writeGuideFixture } from "./fixture.ts";
import { neighbor } from "../../../packages/schema/tests/fixture.ts";
const directories: string[] = [];
afterEach(async () => {
  await Promise.all(
    directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })),
  );
});

test("友邻与目录共享同一资源目录，并校验完整引用图", async () => {
  const directory = await mkdtemp(path.join(tmpdir(), "loomix-neighbor-release-"));
  directories.push(directory);
  const { dataset, imageIndex } = await writeFixture(directory);
  const image = { assetId: imageIndex.images[0]!.assetId, variant: imageIndex.images[0]!.variant };
  const owner = neighbor(11);
  owner.images.role = image;
  dataset.neighbors.neighbors.push(owner);
  await writeDocuments(directory, dataset, imageIndex);
  const content = await validateWebsiteResources(directory);
  expect(content.imageFiles).toHaveLength(1);
  owner.gifts.love = { itemIds: [999], tagIds: [] };
  await writeDocuments(directory, dataset, imageIndex);
  await expect(validateWebsiteResources(directory)).rejects.toThrow("Unknown item 999");
});
test("rejects undeclared files in nested directories", async () => {
  const directory = await mkdtemp(path.join(tmpdir(), "loomix-neighbor-release-"));
  directories.push(directory);
  await writeFixture(directory);
  await writeFile(path.join(directory, "zh-CN/extra.json"), "{}");
  await expect(validateWebsiteResources(directory)).rejects.toThrow("exactly the declared");
});

test("视频来源哈希与播放文件哈希分开校验，拒绝缺失、篡改或格式错误的 MP4", async () => {
  const directory = await mkdtemp(path.join(tmpdir(), "loomix-guide-release-"));
  directories.push(directory);
  const payload = Buffer.from("broken mp4");
  const { video } = await writeGuideFixture(directory, payload);
  const file = path.join(directory, "assets", `${video.sha256}.mp4`);
  await expect(validateWebsiteResources(directory)).rejects.toThrow("exactly the declared");
  await writeFile(file, Buffer.alloc(payload.length));
  await expect(validateWebsiteResources(directory)).rejects.toThrow("Video SHA-256");
  await writeFile(file, payload);
  await expect(validateWebsiteResources(directory)).rejects.toThrow("MP4 容器无效");
});
