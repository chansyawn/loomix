import { emptyConceptIcons } from "@loomix/schema/assets";
import { context, material, source } from "../../../packages/schema/tests/fixture.ts";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { emptyDataset } from "@loomix/schema/dataset";
import type { Dataset } from "@loomix/schema/dataset";
import type { ImageIndex } from "@loomix/schema/assets";
import {
  WEBSITE_RESOURCE_MANIFEST_FILE,
  WebsiteResourceManifestSchema,
} from "@loomix/schema/website-resources";
import { writePages } from "../../extraction/src/resource-package/projections/write.ts";
import { readFile } from "node:fs/promises";
import { sha256 } from "../src/release.ts";
export const webp = Buffer.from(
  "UklGRuYAAABXRUJQVlA4WAoAAAAQAAAA/wAA/wAAQUxQSBIAAAABB1DAiAgAKNL//xTR/9T//gNWUDggrgAAADARAJ0BKgABAAE+bTaZSaQjIqEgKACADYlpbuF2sR7cAAAWlsnIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32rAAP7/XGb//ztbDEFS//+tt383sqAAAAAAAAAAAA==",
  "base64",
);
export const imageKey = `assets/${sha256(webp)}.webp`;
export const remoteImageKey = `images/${sha256(webp)}.webp`;

export { context, source };
export function emptyWebsiteResources() {
  return {
    dataset: emptyDataset(context, source),
    imageIndex: { conceptIcons: emptyConceptIcons(), images: [] } as ImageIndex,
  };
}
export async function writeDocuments(directory: string, dataset: Dataset, imageIndex: ImageIndex) {
  writePages(directory, dataset, imageIndex);
  return WebsiteResourceManifestSchema.parse(
    JSON.parse(await readFile(path.join(directory, WEBSITE_RESOURCE_MANIFEST_FILE), "utf8")),
  );
}
export async function writeFixture(directory: string, imageCount = 1, payloads?: Buffer[]) {
  const { dataset, imageIndex } = emptyWebsiteResources();
  await mkdir(path.join(directory, "assets"), { recursive: true });
  for (let i = 0; i < imageCount; i++) {
    const chunk = Buffer.alloc(8 + i * 2);
    chunk.write("JUNK");
    chunk.writeUInt32LE(i * 2, 4);
    const bytes = payloads?.[i] ?? (i === 0 ? webp : Buffer.concat([webp, chunk]));
    if (!payloads && i) bytes.writeUInt32LE(bytes.length - 8, 4);
    const hash = sha256(bytes),
      file = `assets/${hash}.webp`;
    const image = { assetId: `image-${i}`, variant: "icon" as const };
    dataset.catalog.items.push({ ...material(i + 1), image });
    imageIndex.images.push({
      ...image,
      file,
      sha256: hash,
      bytes: bytes.length,
      width: 256,
      height: 256,
    });
    await writeFile(path.join(directory, file), bytes);
  }
  return { dataset, imageIndex, manifest: await writeDocuments(directory, dataset, imageIndex) };
}
