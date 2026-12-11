import path from "node:path";
import {
  parseWebsiteResources,
  datasetFile,
  WEBSITE_IMAGE_INDEX_FILE,
  WEBSITE_RESOURCE_MANIFEST_FILE,
  SearchIndexSchema,
  searchIndexFile,
  websiteViewLocales,
  WebsiteDatasetSchema,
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
  const base = manifest.languages[manifest.locale];
  if (!base) throw new Error("资源清单缺少基础语言");
  const documents = await Promise.all([
    readDocument(datasetFile(manifest.locale), base.dataset),
    readDocument(WEBSITE_IMAGE_INDEX_FILE, manifest.imageIndex),
    readDocument(searchIndexFile(manifest.locale), base.searchIndex),
  ]);
  const [dataset, imageIndex, searchIndex] = documents.map(({ bytes }) =>
    JSON.parse(bytes.toString("utf8")),
  );
  const resources = parseWebsiteResources({ manifest, dataset, imageIndex, searchIndex });
  const indexed = resources.searchIndex.map(({ id, kind }) => `${kind}/${id}`);
  const localized = await Promise.all(
    websiteViewLocales.flatMap((locale) => {
      const language = manifest.languages[locale];
      if (!language || locale === manifest.locale) return [];
      return [
        (async () => {
          const files = await Promise.all([
            readDocument(datasetFile(locale), language.dataset),
            readDocument(searchIndexFile(locale), language.searchIndex),
          ]);
          const data = WebsiteDatasetSchema.parse(JSON.parse(files[0].bytes.toString("utf8")));
          if (data.context.locale !== locale) throw new Error(`数据集语言不符：${locale}`);
          const index = SearchIndexSchema.parse(JSON.parse(files[1].bytes.toString("utf8")));
          const ids = index.map(({ id, kind }) => `${kind}/${id}`);
          if (JSON.stringify(ids) !== JSON.stringify(indexed))
            throw new Error(`搜索索引条目在 ${locale} 中不一致`);
          parseWebsiteResources({
            manifest,
            dataset: { ...data, context: { ...data.context, locale: manifest.locale } },
            imageIndex: resources.imageIndex,
            searchIndex: index,
          });
          return files;
        })(),
      ];
    }),
  );
  return { resources, documents: [...documents, ...localized.flat()] };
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
