import {
  WEBSITE_IMAGE_INVENTORY_FILE,
  WEBSITE_RESOURCE_MANIFEST_FILE,
  PublishedWebsiteResourceManifestSchema,
  type PublishedWebsiteResourceManifest,
} from "@loomix/schema/website-resources";
import { sha256 } from "./release.ts";
import type { DocumentFile, LocalImageFile, ValidatedWebsiteResources } from "./validate.ts";
import { readViewImageInventory } from "./views.ts";

export interface PreparedWebsiteRelease {
  manifest: PublishedWebsiteResourceManifest;
  manifestSha256: string;
  documents: DocumentFile[];
  imageFiles: LocalImageFile[];
}

export function prepareWebsiteRelease(content: ValidatedWebsiteResources): PreparedWebsiteRelease {
  const { files, views, ...context } = content.websiteResources.manifest;
  if (!views) throw new Error("本地资源包缺少网站派生资料，请重新打包并安装。");
  const {
    path: searchPath,
    sha256: searchHash,
    bytes: searchBytes,
  } = files.find(({ kind }) => kind === "search-index")!;
  const manifest = PublishedWebsiteResourceManifestSchema.parse({
    ...context,
    views,
    searchIndex: { sha256: searchHash, bytes: searchBytes },
  });
  const documents = new Map(content.documents.map((document) => [document.key, document]));
  const inventory = documents.get(WEBSITE_IMAGE_INVENTORY_FILE)!;
  const images = readViewImageInventory(manifest.views.imageInventory, inventory.bytes);
  const bytes = Buffer.from(JSON.stringify(manifest, null, 2) + "\n");
  const manifestSha256 = sha256(bytes);
  return {
    manifest,
    manifestSha256,
    documents: [
      documents.get(searchPath)!,
      inventory,
      ...views.files.map(({ path }) => documents.get(path)!),
      { key: WEBSITE_RESOURCE_MANIFEST_FILE, bytes, sha256: manifestSha256 },
    ],
    imageFiles: content.imageFiles.filter((image) => images.has(image.sha256)),
  };
}
