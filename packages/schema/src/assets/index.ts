import { z } from "zod";
import { HashSchema, IdSchema, NullableTextSchema } from "../common/identity.ts";

export const AssetIdSchema = z.string().min(1);
export const ImageVariantSchema = z.enum([
  "icon",
  "concept-icon",
  "banner",
  "illustration",
  "card-background",
  "video-poster",
]);
export const ImageRefSchema = z.strictObject({
  assetId: AssetIdSchema,
  variant: ImageVariantSchema,
});
export const ImageFileSchema = z.string().regex(/^assets\/[a-f0-9]{64}\.webp$/);
export const VideoFileSchema = z.string().regex(/^assets\/[a-f0-9]{64}\.mp4$/);
export const SHARED_IMAGE_PREFIX = "images/";
export const SHARED_VIDEO_PREFIX = "videos/";
export const SharedVideoKeySchema = z
  .string()
  .regex(new RegExp(`^${SHARED_VIDEO_PREFIX}[a-f0-9]{64}\\.mp4$`));
export const SharedImageKeySchema = z
  .string()
  .regex(new RegExp(`^${SHARED_IMAGE_PREFIX}[a-f0-9]{64}\\.webp$`));
export const WebsiteImageFileSchema = ImageRefSchema.extend({
  file: ImageFileSchema,
  sha256: HashSchema,
  bytes: z.number().int().positive(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
}).refine(
  (image) => image.file === `assets/${image.sha256}.webp`,
  "Image file must match its hash",
);
const conceptImage = ImageRefSchema.extend({
  assetId: HashSchema,
  variant: z.literal("concept-icon"),
}).nullable();
const entry = z.strictObject({ id: IdSchema, name: NullableTextSchema, image: conceptImage });
const entries = entry
  .array()
  .refine(
    (rows) => new Set(rows.map((row) => row.id)).size === rows.length,
    "Duplicate concept id",
  );
export const ConceptIconsSchema = z.strictObject({
  effects: entries,
  cookware: entries,
  difficulties: entries,
  habits: entries,
  giftPreferences: entries,
  clothingParts: entries,
  fertilizer: entries,
  omnidexTabs: entry
    .extend({ groupId: IdSchema })
    .array()
    .refine(
      (rows) => new Set(rows.map((row) => `${row.groupId}/${row.id}`)).size === rows.length,
      "Duplicate tab",
    ),
  furnitureCategories: z
    .strictObject({
      id: IdSchema,
      category: NullableTextSchema,
      subcategory: NullableTextSchema,
      categoryImage: conceptImage,
      subcategoryImage: conceptImage,
    })
    .array()
    .refine(
      (rows) => new Set(rows.map((row) => row.id)).size === rows.length,
      "Duplicate furniture category id",
    ),
});
export type ConceptIcons = z.infer<typeof ConceptIconsSchema>;
export function emptyConceptIcons(): ConceptIcons {
  return {
    effects: [],
    cookware: [],
    difficulties: [],
    habits: [],
    giftPreferences: [],
    clothingParts: [],
    fertilizer: [],
    omnidexTabs: [],
    furnitureCategories: [],
  };
}
export function conceptImages(icons: ConceptIcons) {
  return [
    ...icons.effects,
    ...icons.cookware,
    ...icons.difficulties,
    ...icons.habits,
    ...icons.giftPreferences,
    ...icons.clothingParts,
    ...icons.fertilizer,
    ...icons.omnidexTabs,
  ]
    .map((row) => row.image)
    .concat(icons.furnitureCategories.flatMap((row) => [row.categoryImage, row.subcategoryImage]))
    .filter((image) => image !== null);
}
export const ImageIndexSchema = z.strictObject({
  images: WebsiteImageFileSchema.array(),
  conceptIcons: ConceptIconsSchema,
});
export type ImageRef = z.infer<typeof ImageRefSchema>;
export type WebsiteImageFile = z.infer<typeof WebsiteImageFileSchema>;
export type ImageIndex = z.infer<typeof ImageIndexSchema>;
export const parseImageIndex = (input: unknown): ImageIndex => ImageIndexSchema.parse(input);
export const imageKey = (image: ImageRef): string => `${image.assetId}:${image.variant}`;

export function sharedImageKey(sha256: string): string {
  return `${SHARED_IMAGE_PREFIX}${HashSchema.parse(sha256)}.webp`;
}

export function sharedVideoKey(sha256: string): string {
  return `${SHARED_VIDEO_PREFIX}${HashSchema.parse(sha256)}.mp4`;
}

export function sharedAssetPath(file: string): string {
  if (file.endsWith(".mp4")) {
    const hash = VideoFileSchema.parse(file).slice("assets/".length, -".mp4".length);
    return `/${sharedVideoKey(hash)}`;
  }
  const hash = ImageFileSchema.parse(file).slice("assets/".length, -".webp".length);
  return `/${sharedImageKey(hash)}`;
}

export function videoPoster(assetId: string): ImageRef {
  return { assetId, variant: "video-poster" };
}

export function createImageResolver(
  imageIndex: Pick<ImageIndex, "images">,
): (image: ImageRef | null) => string | null {
  const index = new Map(imageIndex.images.map((image) => [imageKey(image), image.file]));
  return (image) => (image === null ? null : (index.get(imageKey(image)) ?? null));
}
