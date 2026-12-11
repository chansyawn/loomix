import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import { parseDataset } from "@loomix/schema/dataset";
import { loadWebsiteResources } from "@loomix/resources/website-resources";
import {
  createViewEncoder,
  viewFile,
  WEBSITE_IMAGE_INVENTORY_FILE,
  WEBSITE_RESOURCE_MANIFEST_FILE,
  WEBSITE_VIEW_FORMAT_VERSION,
  websiteViewPaths,
  type LocalWebsiteResourceManifest,
} from "@loomix/schema/website-resources";

export async function generateResourceViews(directory: string, source?: string) {
  const resources = await loadWebsiteResources(directory);
  const { manifest, imageIndex } = resources;
  const dataset = source
    ? parseDataset(JSON.parse(await readFile(source, "utf8")))
    : resources.dataset;
  const website = fileURLToPath(new URL("../", import.meta.url));
  const server = await createServer({
    root: website,
    configFile: false,
    envDir: false,
    server: { middlewareMode: true, watch: null, ws: false },
    resolve: { tsconfigPaths: true },
  });
  try {
    const { deriveWebsiteViews } = (await server.ssrLoadModule(
      "/scripts/resource-views/derive.ts",
    )) as typeof import("./resource-views/derive.ts");
    const encode = createViewEncoder(imageIndex, manifest.locale);
    const expected = new Set(websiteViewPaths(dataset));
    const files: NonNullable<LocalWebsiteResourceManifest["views"]>["files"] = [];
    const createdDirectories = new Set<string>();
    const availableImages = new Map(imageIndex.images.map(({ sha256, bytes }) => [sha256, bytes]));
    const usedImages = new Map<
      string,
      { sha256: string; width: number; height: number; bytes: number }
    >();
    for (const [kind, data] of deriveWebsiteViews({ ...resources, dataset })) {
      if (!expected.delete(kind)) throw new Error(`重复或无效的网站资料：${kind}`);
      const name = viewFile(manifest.locale, kind);
      const destination = path.join(directory, name);
      const parent = path.dirname(destination);
      if (!createdDirectories.has(parent)) {
        await mkdir(parent, { recursive: true });
        createdDirectories.add(parent);
      }
      const document = encode(kind, data);
      for (const image of document.images)
        usedImages.set(image.sha256, { ...image, bytes: availableImages.get(image.sha256)! });
      const bytes = Buffer.from(JSON.stringify(document));
      await writeFile(destination, bytes);
      files.push({
        path: name,
        bytes: bytes.length,
        sha256: createHash("sha256").update(bytes).digest("hex"),
      });
    }
    if (expected.size) throw new Error(`未生成网站资料：${[...expected].slice(0, 5).join(", ")}`);
    files.sort((left, right) => (left.path < right.path ? -1 : left.path > right.path ? 1 : 0));
    const inventory = [...usedImages.values()].sort((left, right) =>
      left.sha256.localeCompare(right.sha256, "en"),
    );
    const inventoryBytes = Buffer.from(JSON.stringify(inventory));
    const imageInventory = {
      bytes: inventoryBytes.length,
      sha256: createHash("sha256").update(inventoryBytes).digest("hex"),
    };
    await writeFile(path.join(directory, WEBSITE_IMAGE_INVENTORY_FILE), inventoryBytes);
    await writeFile(
      path.join(directory, WEBSITE_RESOURCE_MANIFEST_FILE),
      JSON.stringify(
        {
          ...manifest,
          views: { formatVersion: WEBSITE_VIEW_FORMAT_VERSION, files, imageInventory },
        },
        null,
        2,
      ) + "\n",
    );
  } finally {
    await server.close();
  }
}

if (import.meta.main) {
  const directory = process.argv[2];
  if (!directory) throw new Error("缺少网站资源目录");
  await generateResourceViews(directory, process.argv[3]);
}
