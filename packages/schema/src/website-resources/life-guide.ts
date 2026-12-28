import { z } from "zod";
import {
  createImageResolver,
  ImageFileSchema,
  VideoFileSchema,
  videoPoster,
  type ImageIndex,
} from "../assets/index.ts";
import { HashSchema } from "../common/identity.ts";
import { IntroductionSchema, LifeGuideSchema, type GuideContent } from "../life-guide/index.ts";
import type { Dataset } from "../dataset/index.ts";

const videoMetadata = z.strictObject({
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  durationMs: z.number().int().positive(),
});

export const WebsiteVideoInventorySchema = videoMetadata
  .extend({
    assetId: HashSchema,
    sha256: HashSchema,
    bytes: z.number().int().positive(),
  })
  .array()
  .refine(
    (videos) => new Set(videos.map((video) => video.assetId)).size === videos.length,
    "视频库存存在重复的来源",
  );
export type WebsiteVideo = z.infer<typeof WebsiteVideoInventorySchema>[number];

const page = LifeGuideSchema.shape.pages.element;
const content = page.shape.keyboard.extend({
  image: ImageFileSchema.nullable(),
  video: videoMetadata.extend({ file: VideoFileSchema, poster: ImageFileSchema }).nullable(),
});
export const GuideViewSchema = LifeGuideSchema.extend({
  introductions: IntroductionSchema.array(),
  categories: LifeGuideSchema.shape.categories.element.extend({ icon: ImageFileSchema }).array(),
  pages: page.extend({ keyboard: content, touch: content.nullable() }).array(),
});
export type GuideView = z.infer<typeof GuideViewSchema>;

export function projectGameGuide(
  { lifeGuide: guide, introductions }: Pick<Dataset, "lifeGuide" | "introductions">,
  index: ImageIndex,
  videos: readonly WebsiteVideo[],
): GuideView {
  const image = createImageResolver(index);
  const byId = new Map(videos.map((video) => [video.assetId, video]));
  function resolve(value: GuideContent) {
    const illustration = image(value.image);
    if (!value.video) return { ...value, image: illustration, video: null };
    const video = byId.get(value.video);
    const poster = image(videoPoster(value.video));
    if (!video || !poster) throw new Error(`生活指南缺少视频或封面：${value.video}`);
    const { width, height, durationMs, sha256 } = video;
    return {
      ...value,
      image: illustration,
      video: { file: `assets/${sha256}.mp4`, poster, width, height, durationMs },
    };
  }
  return {
    introductions,
    categories: guide.categories.map((entry) => ({ ...entry, icon: image(entry.icon)! })),
    pages: guide.pages.map((entry) => ({
      ...entry,
      keyboard: resolve(entry.keyboard),
      touch: entry.touch && resolve(entry.touch),
    })),
  };
}
