import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { readPublishedDocument, verifyPublishedManifest } from "@loomix/resources/release";
import { sharedAssetPath } from "@loomix/schema/assets";
import type { WebsiteFileDigest } from "@loomix/schema/website-resources";
import {
  localResourceManifest,
  verifyResourceVersion,
  type ResourceConfig,
} from "./resource-config.ts";

export async function indexSource(resources: ResourceConfig) {
  const { manifest, publishedAt } =
    resources.source === "local"
      ? { manifest: localResourceManifest(resources.directory), publishedAt: undefined }
      : await verifyPublishedManifest(
          resources.resourceBaseUrl,
          fetch,
          undefined,
          resources.manifestSha256,
        );
  if (resources.source === "remote") verifyResourceVersion(resources, manifest, publishedAt);
  async function readBytes(file: string, digest: WebsiteFileDigest) {
    const bytes =
      resources.source === "local"
        ? await readFile(path.join(resources.directory, file))
        : await readPublishedDocument(
            resources.resourceBaseUrl,
            file.startsWith("assets/") ? sharedAssetPath(file) : file,
          );
    if (
      bytes.length !== digest.bytes ||
      createHash("sha256").update(bytes).digest("hex") !== digest.sha256
    )
      throw new Error(`站点索引资料校验失败：${file}`);
    return bytes;
  }
  async function read(file: string, digest: WebsiteFileDigest) {
    return JSON.parse((await readBytes(file, digest)).toString("utf8")) as unknown;
  }

  const files = new Map(manifest.views.files.map((file) => [file.path, file]));
  return { files, manifest, publishedAt, read, readBytes };
}

export type IndexSource = Awaited<ReturnType<typeof indexSource>>;
