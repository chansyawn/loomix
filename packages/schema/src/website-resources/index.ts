import { z } from "zod";
import { GameplayTagsSchema } from "../gameplay-tags/index.ts";
import { ImageIndexSchema, conceptImages, imageKey } from "../assets/index.ts";
import { CatalogSchema } from "../catalog/index.ts";
import { ContextSchema, HashSchema, SourceSchema, assertValid } from "../common/identity.ts";
import { createIssueCollector } from "../common/identity.ts";
import type { ValidationIssue } from "../common/identity.ts";
import { DatasetSchema, validateDataset } from "../dataset/index.ts";
import { referencedImages } from "../dataset/images.ts";
import { NeighborsSchema } from "../neighbors/index.ts";
import { StarseaSchema } from "../starsea/index.ts";
import { VignettesSchema } from "../vignettes/index.ts";
import { FertilizerBlendSchema } from "../fertilizer-blend/index.ts";
import { HairDyeingSchema } from "../hair-dyeing/index.ts";
import { buildSearchIndex, SearchIndexSchema } from "./search-index.ts";
export * from "./search-index.ts";
export * from "./views.ts";
import { isViewFile, staticViewPaths, viewFile, WEBSITE_VIEW_FORMAT_VERSION } from "./views.ts";

export const WEBSITE_RESOURCE_MANIFEST_FILE = "resource-manifest.json";

export const documentSchemas = {
  "search-index": SearchIndexSchema,
  "gameplay-tags": GameplayTagsSchema,
  catalog: CatalogSchema,
  neighbors: NeighborsSchema,
  starsea: StarseaSchema,
  vignettes: VignettesSchema,
  "hair-dyeing": HairDyeingSchema,
  "fertilizer-blend": FertilizerBlendSchema,
  "image-index": ImageIndexSchema,
};
export const WebsiteResourceDocumentTypeSchema = z.enum([
  "search-index",
  "gameplay-tags",
  "catalog",
  "neighbors",
  "starsea",
  "vignettes",
  "hair-dyeing",
  "fertilizer-blend",
  "image-index",
]);
export type WebsiteResourceDocumentType = z.infer<typeof WebsiteResourceDocumentTypeSchema>;
const WebsiteResourceDocumentFileSchema = z.strictObject({
  kind: WebsiteResourceDocumentTypeSchema,
  path: z.string().regex(/^(?:[a-z]{2}-[A-Z]{2}\/)?[a-z]+(?:-[a-z]+)*\.json$/),
  sha256: HashSchema,
  bytes: z.number().int().positive(),
});
export const WebsiteFileDigestSchema = z.strictObject({
  bytes: z.number().int().positive(),
  sha256: HashSchema,
});
export type WebsiteFileDigest = z.infer<typeof WebsiteFileDigestSchema>;
const viewFiles = WebsiteFileDigestSchema.extend({ path: z.string().refine(isViewFile) }).array();
const viewsSchema = z.strictObject({
  formatVersion: z.literal(WEBSITE_VIEW_FORMAT_VERSION),
  imageInventory: WebsiteFileDigestSchema,
  files: viewFiles,
});

export const PublishedWebsiteResourceManifestSchema = ContextSchema.extend({
  source: SourceSchema,
  searchIndex: WebsiteFileDigestSchema,
  views: viewsSchema,
})
  .strict()
  .refine(({ locale, views }) => {
    const paths = new Set(views.files.map(({ path }) => path));
    return (
      paths.size === views.files.length &&
      views.files.every(({ path }) => path.startsWith(`${locale}/`)) &&
      staticViewPaths.every((kind) => paths.has(viewFile(locale, kind)))
    );
  }, "Invalid website view paths");

export type PublishedWebsiteResourceManifest = z.infer<
  typeof PublishedWebsiteResourceManifestSchema
>;

// 资源上下文只在清单中声明一次，各文档通过哈希绑定到清单。
export const LocalWebsiteResourceManifestSchema = ContextSchema.extend({
  source: SourceSchema,
  files: WebsiteResourceDocumentFileSchema.array(),
  views: viewsSchema.optional(),
}).superRefine((manifest, ctx) => {
  if (
    manifest.files.length !== WebsiteResourceDocumentTypeSchema.options.length ||
    WebsiteResourceDocumentTypeSchema.options.some(
      (kind) => manifest.files.filter((file) => file.kind === kind).length !== 1,
    )
  )
    ctx.addIssue({
      code: "custom",
      path: ["files"],
      message: "Exactly one document of every kind is required",
    });
  const viewPaths = manifest.views?.files.map((file) => file.path) ?? [];
  if (
    new Set(viewPaths).size !== viewPaths.length ||
    viewPaths.some((path) => !path.startsWith(`${manifest.locale}/`))
  )
    ctx.addIssue({ code: "custom", path: ["views"], message: "Invalid website view paths" });
  for (const [index, file] of manifest.files.entries())
    if (file.path !== documentPath(file.kind, manifest.locale))
      ctx.addIssue({
        code: "custom",
        path: ["files", index, "path"],
        message: "Unexpected document path",
      });
});
export const WebsiteResourcesSchema = z.strictObject({
  manifest: LocalWebsiteResourceManifestSchema,
  dataset: DatasetSchema,
  imageIndex: ImageIndexSchema,
  searchIndex: SearchIndexSchema,
});
export type LocalWebsiteResourceManifest = z.infer<typeof LocalWebsiteResourceManifestSchema>;
export type WebsiteResources = z.infer<typeof WebsiteResourcesSchema>;
export function documentPath(kind: WebsiteResourceDocumentType, locale: string): string {
  return kind === "image-index" ? "image-index.json" : `${locale}/${kind}.json`;
}
export const parseLocalWebsiteResourceManifest = (input: unknown): LocalWebsiteResourceManifest =>
  LocalWebsiteResourceManifestSchema.parse(input);

function validateWebsiteResources(resources: WebsiteResources): ValidationIssue[] {
  const { dataset, imageIndex, manifest } = resources;
  const { issues, issue } = createIssueCollector("invalid_website_resources");
  issues.push(...validateDataset(dataset));
  if (
    JSON.stringify(resources.searchIndex) !==
    JSON.stringify(SearchIndexSchema.parse(buildSearchIndex(dataset)))
  )
    issue(["searchIndex"], "Search index does not match dataset");
  for (const field of ["datasetId", "locale", "formatVersion"] as const)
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

export function assembleWebsiteResources(
  manifest: LocalWebsiteResourceManifest,
  documents: ReadonlyMap<WebsiteResourceDocumentType, unknown>,
): WebsiteResources {
  return parseWebsiteResources({
    manifest,
    dataset: {
      context: {
        formatVersion: manifest.formatVersion,
        datasetId: manifest.datasetId,
        locale: manifest.locale,
      },
      source: manifest.source,
      gameplayTags: documents.get("gameplay-tags"),
      catalog: documents.get("catalog"),
      neighbors: documents.get("neighbors"),
      starsea: documents.get("starsea"),
      vignettes: documents.get("vignettes"),
      hairDyeing: documents.get("hair-dyeing"),
      fertilizerBlend: documents.get("fertilizer-blend"),
    },
    imageIndex: documents.get("image-index"),
    searchIndex: documents.get("search-index"),
  });
}
