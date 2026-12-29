import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { HashSchema } from "@loomix/schema/common";
import { profile } from "../../profile.ts";
import { within } from "../../paths.ts";
import { digest } from "../../workflow/hashing.ts";
import { readJson } from "../../workflow/json.ts";
import { VIDEOS_FILE } from "../files.ts";
import {
  extractedVideoSchema,
  guideVideoReference,
  guideVideoSchema,
  videoFile,
  type ExtractedVideo,
  type GuideVideo,
} from "./model.ts";

export const guideMediaFile = "external/life-guide-videos.json";

const originSchema = z.strictObject({
  reference: guideVideoSchema.shape.reference,
  sourceSha256: HashSchema,
  sha256: HashSchema,
});
type Origin = z.infer<typeof originSchema>;
type SourceHash = (source: string) => string | undefined;

export function videoSourcePath(reference: string): string {
  return `${profile.lifeGuide.videoDirectory}/${guideVideoReference(reference)}`;
}

function originsFor(directory: string, videos: readonly GuideVideo[]) {
  const origins = originSchema
    .array()
    .parse(readJson(path.join(directory, "source", guideMediaFile)));
  const references = [...new Set(videos.map(({ reference }) => reference))].sort();
  assert.deepEqual(
    origins.map(({ reference }) => reference),
    references,
    "生活指南视频引用已变化，请复核客户端分页、设备和原片清单",
  );
  return origins;
}

// 无声 MPEG-1 基本流。序列头的帧率码按标准顺序排列，不能用容器探测得到的默认帧率。
const frameRates = [24000 / 1001, 24, 25, 30000 / 1001, 30, 50, 60000 / 1001, 60];
const pictureStart = Buffer.from([0, 0, 1, 0]);

function describeVideo(origin: Origin, bytes: Buffer): ExtractedVideo {
  const { sha256, reference } = origin;
  assert.equal(digest(bytes), sha256, `生活指南原片摘要不符 ${reference}`);
  if (bytes.length < 8 || bytes.readUInt32BE(0) !== 0x000001b3)
    throw new Error(`生活指南原片缺少 MPEG-1 序列头 ${reference}`);
  const dimensions = bytes.readUIntBE(4, 3);
  let frames = 0;
  for (
    let offset = bytes.indexOf(pictureStart);
    offset !== -1;
    offset = bytes.indexOf(pictureStart, offset + pictureStart.length)
  )
    frames++;
  return extractedVideoSchema.parse({
    reference,
    source: videoSourcePath(reference),
    file: videoFile(sha256),
    sha256,
    bytes: bytes.length,
    codec: "mpeg1",
    width: dimensions >>> 12,
    height: dimensions & 0xfff,
    fps: frameRates[(bytes[7]! & 0x0f) - 1],
    frames,
  });
}

function verifySource(origin: Origin, sourceHash: SourceHash) {
  const source = videoSourcePath(origin.reference);
  assert.equal(
    sourceHash(source),
    origin.sourceSha256,
    `生活指南视频来源已变化，请复核原片 ${source}`,
  );
}

export function exportVideos(options: {
  videos: readonly GuideVideo[];
  sourceHash: SourceHash;
  work: string;
  originals: string;
}): ExtractedVideo[] {
  const origins = originsFor(options.work, options.videos);
  const directory = path.join(options.work, "videos");
  fs.mkdirSync(directory, { recursive: true });
  return origins.map((origin) => {
    verifySource(origin, options.sourceHash);
    const file = within(options.originals, `${origin.sha256}.m1v`);
    if (!fs.existsSync(file)) throw new Error(`缺少生活指南原片 ${origin.reference}：${file}`);
    const bytes = fs.readFileSync(file);
    const entry = describeVideo(origin, bytes);
    const target = within(options.work, entry.file);
    if (!fs.existsSync(target)) fs.writeFileSync(target, bytes, { flag: "wx" });
    return entry;
  });
}

export function verifyVideoManifest(
  directory: string,
  videos: readonly GuideVideo[],
  manifest: readonly ExtractedVideo[],
): void {
  const origins = originsFor(directory, videos);
  const entries = origins.map((origin) =>
    describeVideo(origin, fs.readFileSync(within(directory, videoFile(origin.sha256)))),
  );
  assert.deepEqual(manifest, entries, "封存的生活指南原片与清单不符");
}

export function readVideos(directory: string): ExtractedVideo[] {
  return extractedVideoSchema.array().parse(readJson(path.join(directory, VIDEOS_FILE)));
}

export function verifyVideosExport(
  directory: string,
  videos: readonly GuideVideo[],
  sourceHash: SourceHash,
): void {
  for (const origin of originsFor(directory, videos)) verifySource(origin, sourceHash);
  verifyVideoManifest(directory, videos, readVideos(directory));
}
