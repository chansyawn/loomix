import fs from "node:fs";
import path from "node:path";
import { execa } from "execa";
import { videoPoster, type WebsiteImageFile } from "@loomix/schema/assets";
import { WEBSITE_VIDEO_INVENTORY_FILE, type WebsiteVideo } from "@loomix/schema/website-resources";
import type { VerifiedExtraction } from "../extraction/bundle.ts";
import { cachedDirectory } from "../extraction/cache.ts";
import { cacheRoot, within } from "../paths.ts";
import { forEachConcurrent } from "../workflow/concurrency.ts";
import { digest } from "../workflow/hashing.ts";
import { writeJson } from "../workflow/json.ts";
import { WEBSITE_RESOURCE_DIRECTORY } from "./files.ts";
import { renderImage } from "./images.ts";

const videoOptions = [
  "-map",
  "0:v:0",
  "-an",
  "-c:v",
  "libx264",
  "-preset",
  "medium",
  "-crf",
  "23",
  "-pix_fmt",
  "yuv420p",
  "-fps_mode",
  "passthrough",
  "-movflags",
  "+faststart",
  "-movie_timescale",
  "120000",
];
const posterOptions = ["-map", "0:v:0", "-vf", "thumbnail=30", "-frames:v", "1"];

export async function videoEncoderIdentity() {
  const { stdout } = await execa("ffmpeg", ["-version"]);
  // 动态链接的 libx264 可独立升级，使用带编码器版本信息的固定样本识别实际编码器。
  const sample = await execa(
    "ffmpeg",
    [
      "-nostdin",
      "-v",
      "error",
      "-f",
      "lavfi",
      "-i",
      "color=s=16x16",
      "-frames:v",
      "1",
      "-c:v",
      "libx264",
      "-f",
      "h264",
      "pipe:1",
    ],
    { encoding: "buffer" },
  );
  return { ffmpeg: stdout.split("\n")[0], libx264: digest(sample.stdout) };
}

export async function renderVideos(
  directory: string,
  extraction: Pick<VerifiedExtraction, "directory" | "videos">,
  encoder: Awaited<ReturnType<typeof videoEncoderIdentity>> | null,
) {
  const website = path.join(directory, WEBSITE_RESOURCE_DIRECTORY);
  fs.mkdirSync(path.join(website, "assets"), { recursive: true });
  const originals = new Map(extraction.videos.map((video) => [video.sha256, video]));
  const sources = [...originals.values()].sort((a, b) => a.sha256.localeCompare(b.sha256, "en"));
  const inventory: WebsiteVideo[] = [];
  const posters: WebsiteImageFile[] = [];
  await forEachConcurrent(sources.entries(), 2, async ([index, source]) => {
    const { sha256: assetId, width, height, frames, fps } = source;
    const file = within(extraction.directory, source.file);
    if (digest(fs.readFileSync(file)) !== assetId)
      throw new Error(`生活指南视频来源哈希不符：${source.file}`);
    const cache = await cachedDirectory(
      path.join(cacheRoot(), "videos"),
      { assetId, encoder, videoOptions, posterOptions },
      async (staging) => {
        await execa("ffmpeg", [
          "-nostdin",
          "-v",
          "error",
          "-xerror",
          "-i",
          file,
          ...videoOptions,
          path.join(staging, "video.mp4"),
          ...posterOptions,
          path.join(staging, "poster.png"),
        ]);
      },
    );
    const bytes = fs.readFileSync(path.join(cache, "video.mp4"));
    const sha256 = digest(bytes);
    fs.writeFileSync(path.join(website, "assets", `${sha256}.mp4`), bytes);
    inventory[index] = {
      assetId,
      sha256,
      bytes: bytes.length,
      width,
      height,
      durationMs: Math.round((frames * 1000) / fps),
    };
    const poster = videoPoster(assetId);
    const image = await renderImage(
      website,
      fs.readFileSync(path.join(cache, "poster.png")),
      poster.variant,
    );
    posters[index] = { ...poster, ...image };
  });
  writeJson(path.join(website, WEBSITE_VIDEO_INVENTORY_FILE), inventory);
  return posters;
}
