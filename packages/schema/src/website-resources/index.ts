import { z } from "zod";
import { ImageIndexSchema, conceptImages, imageKey } from "../assets/index.ts";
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
  TranslatedWebsiteLocaleSchema,
  translatedWebsiteLocales,
  type WebsiteViewLocale,
  staticViewPaths,
  viewFile,
  WebsiteResourceFormatVersionSchema,
} from "./views.ts";
export * from "./search-index.ts";
export * from "./views.ts";
export * from "./omnidex-tabs.ts";

export const WEBSITE_RESOURCE_MANIFEST_FILE = "resource-manifest.json";
export const WEBSITE_DATASET_FILE = "dataset.json";
export const WEBSITE_IMAGE_INDEX_FILE = "image-index.json";
export const WEBSITE_SEARCH_INDEX_FILE = "search-index.json";
export function searchIndexFile(locale: WebsiteViewLocale): string {
  return locale === "zh-CN" || locale === "en-US"
    ? WEBSITE_SEARCH_INDEX_FILE
    : `${locale}/${WEBSITE_SEARCH_INDEX_FILE}`;
}
export function isLocalizedSearchIndexFile(path: string): boolean {
  return translatedWebsiteLocales.some((locale) => path === searchIndexFile(locale));
}

export const WebsiteFileDigestSchema = z.strictObject({
  bytes: z.number().int().positive(),
  sha256: HashSchema,
});
export type WebsiteFileDigest = z.infer<typeof WebsiteFileDigestSchema>;
const viewFiles = WebsiteFileDigestSchema.extend({ path: z.string().refine(isViewFile) }).array();

export const WebsiteResourceManifestSchema = ContextSchema.pick({ datasetId: true, locale: true })
  .extend({
    formatVersion: WebsiteResourceFormatVersionSchema,
    source: SourceSchema,
    dataset: WebsiteFileDigestSchema,
    imageIndex: WebsiteFileDigestSchema,
    searchIndex: WebsiteFileDigestSchema,
    translations: z.record(TranslatedWebsiteLocaleSchema, WebsiteFileDigestSchema).optional(),
    views: z.strictObject({ imageInventory: WebsiteFileDigestSchema, files: viewFiles }),
  })
  .strict()
  .refine(({ locale, views, translations }) => {
    const locales = translations ? [locale, ...translatedWebsiteLocales] : [locale];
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
  searchIndex: SearchIndexSchema,
});
export type WebsiteResources = z.infer<typeof WebsiteResourcesSchema>;

function validateWebsiteResources(resources: WebsiteResources): ValidationIssue[] {
  const { dataset, imageIndex, manifest } = resources;
  const { issues, issue } = createIssueCollector("invalid_website_resources");
  issues.push(...validateDataset(dataset));
  if (
    JSON.stringify(resources.searchIndex) !==
    JSON.stringify(SearchIndexSchema.parse(buildSearchIndex(dataset)))
  )
    issue(["searchIndex"], "Search index does not match dataset");
  for (const field of ["datasetId", "locale"] as const)
    if (manifest[field] !== dataset.context[field])
      issue(["manifest", field], "Website resource context mismatch");
  for (const field of ["gameVersion", "dataRevision", "resourceRevision", "manifestId"] as const)
    if (manifest.source[field] !== dataset.source[field])
      issue(["manifest", "source", field], "Website resource source mismatch");
  const expected = new Set(referencedImages(dataset).map(imageKey));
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
