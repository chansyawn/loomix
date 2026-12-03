import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, expect, test } from "vite-plus/test";
import { validateWebsiteResources } from "../src/website-resources.ts";
import { writeFixture, writeDocuments } from "./fixture.ts";
import { neighbor } from "../../../packages/schema/tests/fixture.ts";
import { sha256 } from "../src/release.ts";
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
  const manifest = await writeDocuments(directory, dataset, imageIndex);
  const content = await validateWebsiteResources(directory);
  expect(content.imageFiles).toHaveLength(1);
  const file = manifest.files.find(({ path }) => path === "zh-CN/details/catalog/1.json")!;
  const filename = path.join(directory, file.path);
  const detail = JSON.parse(await readFile(filename, "utf8"));
  const bytes = Buffer.from(
    JSON.stringify({
      ...detail,
      uses: {
        crafting: [],
        cooking: [
          {
            key: 999,
            name: "未收录菜肴",
            image: null,
            destination: { to: "/catalog/$id", params: { id: "999" }, search: {} },
          },
        ],
      },
    }),
  );
  await writeFile(filename, bytes);
  Object.assign(file, { bytes: bytes.length, sha256: sha256(bytes) });
  await writeFile(path.join(directory, "resource-manifest.json"), JSON.stringify(manifest));
  await expect(validateWebsiteResources(directory)).rejects.toThrow(
    "Missing catalog destination 999",
  );
});
test("rejects undeclared files in nested directories", async () => {
  const directory = await mkdtemp(path.join(tmpdir(), "loomix-neighbor-release-"));
  directories.push(directory);
  await writeFixture(directory);
  await writeFile(path.join(directory, "zh-CN/extra.json"), "{}");
  await expect(validateWebsiteResources(directory)).rejects.toThrow("exactly the declared");
});

test.each([
  ["region", "Missing region 999 in starsea list"],
  ["flowerSeries", "Missing flower series 999 in flowers tool"],
])("拒绝指向未收录列表选项的搜索结果 %s", async (kind, error) => {
  const directory = await mkdtemp(path.join(tmpdir(), "loomix-search-release-"));
  directories.push(directory);
  const { manifest } = await writeFixture(directory);
  const file = manifest.files.find(({ path }) => path === "zh-CN/search-index.json")!;
  const filename = path.join(directory, file.path);
  const bytes = Buffer.from(JSON.stringify([{ kind, id: 999, name: "未收录" }]));
  await writeFile(filename, bytes);
  Object.assign(file, { bytes: bytes.length, sha256: sha256(bytes) });
  await writeFile(path.join(directory, "resource-manifest.json"), JSON.stringify(manifest));
  await expect(validateWebsiteResources(directory)).rejects.toThrow(error);
});
