import { assertDatasetLocale, datasetFile } from "@loomix/schema/dataset";
import path from "node:path";
import {
  parseWebsiteResources,
  WEBSITE_IMAGE_INDEX_FILE,
  WEBSITE_VIDEO_INVENTORY_FILE,
  WEBSITE_RESOURCE_MANIFEST_FILE,
  type WebsiteResources,
  type WebsiteViewLocale,
  searchIndexFile,
  websiteViewLocales,
  WebsiteResourceManifestSchema,
  type WebsiteFileDigest,
  type WebsiteResourceManifest,
} from "@loomix/schema/website-resources";
import { isMissingFile, readRegularFile, sha256 } from "./files.ts";

export type MultilingualResources = WebsiteResources & {
  byLocale: ReadonlyMap<WebsiteViewLocale, WebsiteResources>;
};

export type DocumentFile = {
  key: string;
  bytes: Buffer;
  sha256: string;
};

export async function readWebsiteDocuments(
  manifest: WebsiteResourceManifest,
  read: (key: string) => Promise<Buffer>,
) {
  async function readDocument(key: string, digest: WebsiteFileDigest) {
    const bytes = await read(key).catch((error: unknown) => {
      if (isMissingFile(error))
        throw new Error(`本地网站资源缺少文档：${key}。请重新安装本地资源。`, { cause: error });
      throw error;
    });
    if (bytes.length !== digest.bytes || sha256(bytes) !== digest.sha256)
      throw new Error(`Document SHA-256 or size mismatch: ${key}`);
    return { key, bytes, sha256: digest.sha256 };
  }
  const [images, videos] = await Promise.all([
    readDocument(WEBSITE_IMAGE_INDEX_FILE, manifest.imageIndex),
    readDocument(WEBSITE_VIDEO_INVENTORY_FILE, manifest.views.videoInventory),
  ]);
  const imageIndex = JSON.parse(images.bytes.toString("utf8"));
  const videoInventory = JSON.parse(videos.bytes.toString("utf8"));
  const documents = [images, videos];
  const byLocale = new Map<WebsiteViewLocale, WebsiteResources>();
  let indexed: string | undefined;
  for (const locale of websiteViewLocales) {
    const language = manifest.languages[locale];
    const [dataset, index] = await Promise.all([
      readDocument(datasetFile(locale), language.dataset),
      readDocument(searchIndexFile(locale), language.searchIndex),
    ]);
    const data = parseWebsiteResources({
      manifest,
      imageIndex,
      videoInventory,
      dataset: JSON.parse(dataset.bytes.toString("utf8")),
      searchIndex: JSON.parse(index.bytes.toString("utf8")),
    });
    assertDatasetLocale(
      data.dataset,
      locale,
      byLocale.get(manifest.locale)?.dataset ?? data.dataset,
    );
    const ids = JSON.stringify(data.searchIndex.map(({ kind, id }) => [kind, id]));
    indexed ??= ids;
    if (ids !== indexed) throw new Error(`搜索索引条目在 ${locale} 中不一致`);
    documents.push(dataset, index);
    byLocale.set(locale, data);
  }
  const resources: MultilingualResources = { ...byLocale.get(manifest.locale)!, byLocale };
  return { resources, documents };
}

export async function readLocalWebsiteDocuments(directory: string) {
  const key = WEBSITE_RESOURCE_MANIFEST_FILE;
  const bytes = await readRegularFile(path.join(directory, key)).catch((cause: unknown) => {
    if (isMissingFile(cause))
      throw new Error(`未找到本地网站资源清单：${directory}。请先安装本地资源。`, { cause });
    throw cause;
  });
  let manifest: WebsiteResourceManifest;
  try {
    manifest = WebsiteResourceManifestSchema.parse(JSON.parse(bytes.toString("utf8")));
  } catch (cause) {
    throw new Error(
      `本地网站资源清单不符合当前契约：${directory}。请重新打包并安装本地资源。${cause instanceof Error ? cause.message : String(cause)}`,
      { cause },
    );
  }
  const { resources, documents } = await readWebsiteDocuments(manifest, (file) =>
    readRegularFile(path.join(directory, file)),
  );
  const manifestSha256 = sha256(bytes);
  documents.push({ key, bytes, sha256: manifestSha256 });
  return { resources, manifestSha256, documents };
}

export async function loadWebsiteResources(directory: string) {
  return (await readLocalWebsiteDocuments(directory)).resources;
}
