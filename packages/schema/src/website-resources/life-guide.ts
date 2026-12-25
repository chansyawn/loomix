import { z } from "zod";
import {
  createImageResolver,
  ImageFileSchema,
  ImageRefSchema,
  type ImageIndex,
} from "../assets/index.ts";
import { HashSchema, IdSchema } from "../common/identity.ts";
import { LifeGuideSchema, type GuideContent, type LifeGuide } from "../life-guide/index.ts";

export const VideoFileSchema = z.string().regex(/^videos\/[a-f0-9]{64}\.mp4$/u);
const mediaFields = z.strictObject({
  file: VideoFileSchema,
  sha256: HashSchema,
  bytes: IdSchema,
  poster: ImageRefSchema.extend({ assetId: HashSchema, variant: z.literal("illustration") }),
});

function matchesDigest({ file, sha256 }: { file: string; sha256: string }) {
  return file === `videos/${sha256}.mp4`;
}

const VideoMediaSchema = mediaFields.refine(matchesDigest, "视频路径与摘要不一致");

export const WebsiteVideoSchema = z.strictObject({
  id: HashSchema,
  width: IdSchema,
  height: IdSchema,
  durationMs: IdSchema,
  media: VideoMediaSchema.nullable(),
});
export type WebsiteVideo = z.infer<typeof WebsiteVideoSchema>;

export const VideoInventorySchema = WebsiteVideoSchema.array().refine((videos) => {
  const files = new Map<string, WebsiteVideo>();
  for (const [index, video] of videos.entries()) {
    if (index && videos[index - 1]!.id >= video.id) return false;
    if (!video.media) continue;
    const previous = files.get(video.media.file);
    if (
      previous &&
      (previous.width !== video.width ||
        previous.height !== video.height ||
        previous.durationMs !== video.durationMs ||
        previous.media?.bytes !== video.media.bytes ||
        previous.media.poster.assetId !== video.media.poster.assetId)
    )
      return false;
    files.set(video.media.file, video);
  }
  return true;
}, "视频来源必须按摘要排序且唯一，共用文件的规格和封面须一致");

export function assertPlayableVideos(videos: WebsiteVideo[], guide?: LifeGuide) {
  const missing = new Set(videos.filter((video) => !video.media).map(({ id }) => id));
  if (!missing.size) return;
  const pages: string[] = [];
  for (const { keyboard, touch, page } of guide?.pages ?? []) {
    const variants = [];
    if (keyboard.videoId && missing.has(keyboard.videoId)) variants.push("键鼠");
    const touchId = (touch ?? keyboard).videoId;
    if (touchId && missing.has(touchId)) variants.push("触屏");
    if (variants.length) pages.push(`${keyboard.title} 第 ${page} 页（${variants.join("、")}）`);
  }
  throw new Error(
    `生活指南仍有 ${missing.size} 个视频缺少可播放原片，无法发布。\n${pages.join("\n")}`,
  );
}

const page = LifeGuideSchema.shape.pages.element;
const content = page.shape.keyboard.extend({ image: ImageFileSchema.nullable() });
export const GuideViewSchema = z.strictObject({
  categories: LifeGuideSchema.shape.categories.element.extend({ icon: ImageFileSchema }).array(),
  pages: page.extend({ keyboard: content, touch: content.nullable() }).array(),
  videos: WebsiteVideoSchema.extend({
    media: mediaFields
      .extend({ poster: ImageFileSchema })
      .refine(matchesDigest, "视频路径与摘要不一致")
      .nullable(),
  }).array(),
});
export type GuideView = z.infer<typeof GuideViewSchema>;

export function projectLifeGuide(
  guide: LifeGuide,
  index: ImageIndex,
  videos: WebsiteVideo[],
): GuideView {
  const image = createImageResolver(index);
  const resolve = (value: GuideContent) => ({ ...value, image: image(value.image) });
  return {
    categories: guide.categories.map((entry) => ({ ...entry, icon: image(entry.icon)! })),
    pages: guide.pages.map((entry) => ({
      ...entry,
      keyboard: resolve(entry.keyboard),
      touch: entry.touch && resolve(entry.touch),
    })),
    videos: videos.map(({ media, ...info }) => ({
      ...info,
      media: media && { ...media, poster: image(media.poster)! },
    })),
  };
}
