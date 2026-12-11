import path from "node:path";
import {
  parseWebsiteResources,
  WEBSITE_DATASET_FILE,
  WEBSITE_IMAGE_INDEX_FILE,
  WEBSITE_RESOURCE_MANIFEST_FILE,
  WEBSITE_SEARCH_INDEX_FILE,
  SearchIndexSchema,
  searchIndexFile,
  translatedWebsiteLocales,
  WebsiteResourceManifestSchema,
  type WebsiteFileDigest,
  type WebsiteResourceManifest,
} from "@loomix/schema/website-resources";
import { isMissingFile, readRegularFile, sha256 } from "./files.ts";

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
  const documents = await Promise.all([
    readDocument(WEBSITE_DATASET_FILE, manifest.dataset),
    readDocument(WEBSITE_IMAGE_INDEX_FILE, manifest.imageIndex),
    readDocument(WEBSITE_SEARCH_INDEX_FILE, manifest.searchIndex),
  ]);
  const [dataset, imageIndex, searchIndex] = documents.map(({ bytes }) =>
    JSON.parse(bytes.toString("utf8")),
  );
  if (manifest.translations) {
    const translations = manifest.translations;
    const indexed = SearchIndexSchema.parse(searchIndex).map(({ id, kind }) => `${kind}/${id}`);
    const localized = await Promise.all(
      translatedWebsiteLocales.map(async (locale) => {
        const document = await readDocument(searchIndexFile(locale), translations[locale]);
        const ids = SearchIndexSchema.parse(JSON.parse(document.bytes.toString("utf8"))).map(
          ({ id, kind }) => `${kind}/${id}`,
        );
        if (JSON.stringify(ids) !== JSON.stringify(indexed))
          throw new Error(`搜索索引条目在 ${locale} 中不一致`);
        return document;
      }),
    );
    documents.push(...localized);
  }
  return {
    resources: parseWebsiteResources({ manifest, dataset, imageIndex, searchIndex }),
    documents,
  };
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
