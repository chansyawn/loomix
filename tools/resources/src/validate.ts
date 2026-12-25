import { lstat, readdir } from "node:fs/promises";
import path from "node:path";
import { WEBSITE_IMAGE_INVENTORY_FILE } from "@loomix/schema/website-resources";
import { readRegularFile, sha256 } from "./files.ts";
import {
  readLocalWebsiteDocuments,
  type MultilingualResources,
  type DocumentFile,
} from "./load.ts";
import { createViewVerifier } from "./views.ts";
import { forEachConcurrent } from "./concurrency.ts";

export interface LocalMediaFile {
  key: string;
  path: string;
  sha256: string;
  size: number;
}
export interface ValidatedWebsiteResources extends MultilingualResources {
  manifestSha256: string;
  documents: DocumentFile[];
  imageFiles: LocalMediaFile[];
  videoFiles: LocalMediaFile[];
}

async function filesWithin(directory: string): Promise<string[]> {
  if (!(await lstat(directory)).isDirectory())
    throw new Error(`Expected a real directory: ${directory}`);
  const files: string[] = [];
  const visit = async (prefix: string): Promise<void> => {
    for (const name of await readdir(path.join(directory, prefix))) {
      const relative = prefix ? `${prefix}/${name}` : name;
      const stat = await lstat(path.join(directory, relative));
      if (relative === ".gitkeep" && !stat.isFile())
        throw new Error(".gitkeep must be a regular file");
      if (stat.isSymbolicLink()) throw new Error(`Refusing symbolic link: ${relative}`);
      if (stat.isDirectory()) await visit(relative);
      else if (stat.isFile()) files.push(relative);
      else throw new Error(`Expected a regular file: ${relative}`);
    }
  };
  await visit("");
  return files.filter((file) => file !== ".gitkeep").sort();
}

// 完整解码在提取时执行。安装与发布按盒边界检查封装，避免将画面字节误识别为索引。
function hasFastStartVideo(bytes: Buffer) {
  if (bytes.toString("ascii", 4, 8) !== "ftyp") return false;
  let hasIndex = false;
  let hasData = false;
  for (let offset = 0; offset < bytes.length;) {
    if (offset + 8 > bytes.length) return false;
    const size = bytes.readUInt32BE(offset);
    if (size < 8 || size > bytes.length - offset) return false;
    const type = bytes.toString("ascii", offset + 4, offset + 8);
    if (type === "moov") {
      if (hasIndex || !bytes.subarray(offset + 8, offset + size).includes("avc1")) return false;
      hasIndex = true;
    }
    if (type === "mdat") {
      if (!hasIndex || size === 8) return false;
      hasData = true;
    }
    offset += size;
  }
  return hasData;
}

export async function validateWebsiteResources(
  directory: string,
): Promise<ValidatedWebsiteResources> {
  const [actual, { resources, documents, manifestSha256 }] = await Promise.all([
    filesWithin(directory),
    readLocalWebsiteDocuments(directory),
  ]);
  const { manifest, imageIndex } = resources;
  const inventoryBytes = await readRegularFile(path.join(directory, WEBSITE_IMAGE_INVENTORY_FILE));
  const { verify } = createViewVerifier(resources, inventoryBytes);
  documents.push({
    key: WEBSITE_IMAGE_INVENTORY_FILE,
    bytes: inventoryBytes,
    sha256: manifest.views.imageInventory.sha256,
  });
  const views = new Map<string, DocumentFile>();
  await forEachConcurrent(manifest.views.files, 8, async (file) => {
    const bytes = await readRegularFile(path.join(directory, file.path));
    verify(file, bytes);
    views.set(file.path, { key: file.path, bytes, sha256: file.sha256 });
  });
  documents.push(...views.values());
  const expectedImages = new Map(imageIndex.images.map((image) => [image.file, image]));
  const expectedVideos = new Map(
    manifest.videos.flatMap(({ media }) => (media ? [[media.file, media] as const] : [])),
  );
  const expected = [
    ...documents.map(({ key }) => key),
    ...expectedImages.keys(),
    ...expectedVideos.keys(),
  ].sort();
  if (JSON.stringify(actual) !== JSON.stringify(expected))
    throw new Error(
      "Website resource directory must contain exactly the declared documents and images or videos",
    );
  const imageFiles: LocalMediaFile[] = [];
  for (const [key, image] of expectedImages) {
    const file = path.join(directory, key);
    const bytes = await readRegularFile(file);
    if (sha256(bytes) !== image.sha256 || bytes.length !== image.bytes)
      throw new Error(`Image SHA-256 or size mismatch: ${key}`);
    if (
      bytes.length < 20 ||
      bytes.toString("ascii", 0, 4) !== "RIFF" ||
      bytes.toString("ascii", 8, 12) !== "WEBP" ||
      bytes.readUInt32LE(4) !== bytes.length - 8
    )
      throw new Error(`Invalid WebP container: ${key}`);
    try {
      const { default: sharp } = await import("sharp");
      const { data, info } = await sharp(bytes, { failOn: "warning" })
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
      if (
        data.length !== info.width * info.height * 4 ||
        info.width !== image.width ||
        info.height !== image.height
      )
        throw new Error("Image dimensions or complete pixels mismatch");
    } catch (cause) {
      throw new Error(`Invalid complete WebP image: ${key}`, { cause });
    }
    imageFiles.push({ key, path: file, sha256: image.sha256, size: bytes.length });
  }
  const videoFiles: LocalMediaFile[] = [];
  for (const [key, video] of expectedVideos) {
    const file = path.join(directory, key);
    const bytes = await readRegularFile(file);
    if (bytes.length !== video.bytes || sha256(bytes) !== video.sha256 || !hasFastStartVideo(bytes))
      throw new Error("MP4 文件或摘要异常 " + key);
    videoFiles.push({ key, path: file, sha256: video.sha256, size: bytes.length });
  }
  return { ...resources, manifestSha256, documents, imageFiles, videoFiles };
}
