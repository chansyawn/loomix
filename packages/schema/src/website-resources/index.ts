import { z } from "zod";
import { ImageFileSchema } from "../assets/index.ts";
import { HashSchema, SourceSchema } from "../common/identity.ts";
import { pageKey, pagePath, staticPages, websiteLocale, WEBSITE_FORMAT_VERSION } from "./paths.ts";

export * from "./paths.ts";
export * from "./search-index.ts";

const fileMetadata = z.strictObject({
  sha256: HashSchema,
  bytes: z.number().int().positive(),
});

export const WebsiteResourceBindingSchema = z.strictObject({
  formatVersion: z.literal(WEBSITE_FORMAT_VERSION),
  datasetId: HashSchema,
  locale: websiteLocale,
  source: SourceSchema,
});
export type WebsiteResourceBinding = z.infer<typeof WebsiteResourceBindingSchema>;

export const WebsiteResourceManifestSchema = WebsiteResourceBindingSchema.extend({
  files: fileMetadata.extend({ path: z.string() }).array(),
  images: fileMetadata
    .extend({
      file: ImageFileSchema,
      width: z.number().int().positive(),
      height: z.number().int().positive(),
    })
    .array(),
}).superRefine((manifest, ctx) => {
  const paths = new Set<string>();
  for (const [index, file] of manifest.files.entries()) {
    if (!pageKey(file.path, manifest.locale) || paths.has(file.path))
      ctx.addIssue({
        code: "custom",
        path: ["files", index],
        message: "Invalid or duplicate page path",
      });
    paths.add(file.path);
  }
  for (const page of staticPages)
    if (!paths.has(pagePath(manifest.locale, page)))
      ctx.addIssue({ code: "custom", path: ["files"], message: `Missing page ${page}` });
  const hashes = new Set<string>();
  for (const [index, image] of manifest.images.entries()) {
    if (image.file !== `assets/${image.sha256}.webp` || hashes.has(image.sha256))
      ctx.addIssue({
        code: "custom",
        path: ["images", index],
        message: "Invalid or duplicate image",
      });
    hashes.add(image.sha256);
  }
});
export type WebsiteResourceManifest = z.infer<typeof WebsiteResourceManifestSchema>;
