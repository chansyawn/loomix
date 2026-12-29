import { z } from "zod";
import { ImageIndexSchema, conceptImages, imageKey, videoPoster } from "../assets/index.ts";
import { WebsiteVideoInventorySchema, type WebsiteVideo } from "./life-guide.ts";
import {
  ContextSchema,
  HashSchema,
  SourceSchema,
  assertValid,
  createIssueCollector,
} from "../common/identity.ts";
import type { ValidationIssue } from "../common/identity.ts";
import { DatasetSchema, validateDataset } from "../dataset/index.ts";
import { referencedImages } from "../dataset/images.ts";
import { buildSearchIndex, SearchIndexSchema } from "./search-index.ts";
import {
  isViewFile,
  WebsiteViewLocaleSchema,
  websiteViewLocales,
  type WebsiteViewLocale,
  staticViewPaths,
  viewFile,
  WebsiteResourceFormatVersionSchema,
} from "./views.ts";
export { hasCatalogItemDetail } from "./catalog-detail.ts";
export * from "./life-guide.ts";
export * from "./search-index.ts";
export * from "./views.ts";
export * from "./omnidex-tabs.ts";
export * from "./omnidex-shards.ts";

export const WEBSITE_RESOURCE_MANIFEST_FILE = "resource-manifest.json";
export const WEBSITE_DATASET_FILE = "dataset.json";
export const WEBSITE_IMAGE_INDEX_FILE = "image-index.json";
export const WEBSITE_SEARCH_INDEX_FILE = "search-index.json";
export function datasetFile(locale: WebsiteViewLocale): string {
  return `${locale}/${WEBSITE_DATASET_FILE}`;
}
export function searchIndexFile(locale: WebsiteViewLocale): string {
  return `${locale}/${WEBSITE_SEARCH_INDEX_FILE}`;
}
export function isLocalizedResourceDocument(path: string): boolean {
  return websiteViewLocales.some(
    (locale) => path === datasetFile(locale) || path === searchIndexFile(locale),
  );
}

export const WebsiteDatasetSchema = DatasetSchema.extend({
  context: ContextSchema.extend({ locale: WebsiteViewLocaleSchema }),
});

export const WebsiteFileDigestSchema = z.strictObject({
  bytes: z.number().int().positive(),
  sha256: HashSchema,
});
export type WebsiteFileDigest = z.infer<typeof WebsiteFileDigestSchema>;
const viewFiles = WebsiteFileDigestSchema.extend({ path: z.string().refine(isViewFile) }).array();

export const WebsiteResourceManifestSchema = ContextSchema.pick({ datasetId: true, locale: true })
  .extend({
    locale: z.literal("zh-CN"),
    formatVersion: WebsiteResourceFormatVersionSchema,
    source: SourceSchema,
    imageIndex: WebsiteFileDigestSchema,
    languages: z.record(
      WebsiteViewLocaleSchema,
      z.strictObject({
        dataset: WebsiteFileDigestSchema,
        searchIndex: WebsiteFileDigestSchema,
      }),
    ),
    views: z.strictObject({
      imageInventory: WebsiteFileDigestSchema,
      videoInventory: WebsiteFileDigestSchema,
      files: viewFiles,
    }),
  })
  .strict()
  .refine(({ views }) => {
    const locales = websiteViewLocales;
    const paths = new Set(views.files.map(({ path }) => path));
    return (
      paths.size === views.files.length &&
      views.files.every(({ path }) =>
        locales.some((language) => path.startsWith(`${language}/`)),
      ) &&
      locales.every((language) =>
        staticViewPaths.every((view) => paths.has(viewFile(language, view))),
      )
    );
  }, "Invalid website view paths");
export type WebsiteResourceManifest = z.infer<typeof WebsiteResourceManifestSchema>;

const WebsiteResourcesSchema = z.strictObject({
  manifest: WebsiteResourceManifestSchema,
  dataset: DatasetSchema,
  imageIndex: ImageIndexSchema,
  videoInventory: WebsiteVideoInventorySchema,
  searchIndex: SearchIndexSchema,
});
export type WebsiteResources = z.infer<typeof WebsiteResourcesSchema>;

function validateWebsiteResources(resources: WebsiteResources): ValidationIssue[] {
  const { dataset, imageIndex, videoInventory, manifest } = resources;
  const { issues, issue } = createIssueCollector("invalid_website_resources");
  issues.push(...validateDataset(dataset));
  if (
    JSON.stringify(resources.searchIndex) !==
    JSON.stringify(SearchIndexSchema.parse(buildSearchIndex(dataset)))
  )
    issue(["searchIndex"], "Search index does not match dataset");
  if (manifest.datasetId !== dataset.context.datasetId)
    issue(["manifest", "datasetId"], "Website resource context mismatch");
  for (const field of ["gameVersion", "dataRevision", "resourceRevision", "manifestId"] as const)
    if (manifest.source[field] !== dataset.source[field])
      issue(["manifest", "source", field], "Website resource source mismatch");
  const expected = new Set(referencedImages(dataset).map(imageKey));
  const videoIds = new Set<string>();
  for (const { keyboard, touch } of dataset.lifeGuide.pages) {
    if (keyboard.video) videoIds.add(keyboard.video);
    if (touch?.video) videoIds.add(touch.video);
  }
  const videoFiles = new Map<string, WebsiteVideo>();
  for (const [index, video] of videoInventory.entries()) {
    if (!videoIds.delete(video.assetId)) issue(["videoInventory", index], "未引用的视频");
    const previous = videoFiles.get(video.sha256);
    if (
      previous &&
      (previous.width !== video.width ||
        previous.height !== video.height ||
        previous.durationMs !== video.durationMs ||
        previous.bytes !== video.bytes)
    )
      issue(["videoInventory", index], "视频文件元数据冲突");
    videoFiles.set(video.sha256, video);
    expected.add(imageKey(videoPoster(video.assetId)));
  }
  for (const id of videoIds) issue(["videoInventory"], `缺少视频 ${id}`);
  for (const image of conceptImages(imageIndex.conceptIcons)) expected.add(imageKey(image));
  const seen = new Set<string>();
  const files = new Map<string, (typeof imageIndex.images)[number]>();
  for (const [index, image] of imageIndex.images.entries()) {
    const key = imageKey(image);
    if (seen.has(key) || !expected.has(key))
      issue(["imageIndex", "images", index], "Duplicate or unreferenced image");
    seen.add(key);
    const previous = files.get(image.file);
    if (
      previous &&
      (previous.bytes !== image.bytes ||
        previous.width !== image.width ||
        previous.height !== image.height)
    )
      issue(["imageIndex", "images", index], "Conflicting image file metadata");
    files.set(image.file, image);
  }
  for (const key of expected)
    if (!seen.has(key)) issue(["imageIndex", "images"], `Missing image ${key}`);
  return issues;
}
export function parseWebsiteResources(input: unknown): WebsiteResources {
  const resources = WebsiteResourcesSchema.parse(input);
  assertValid(validateWebsiteResources(resources));
  return resources;
}
