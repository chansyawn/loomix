import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { profile } from "../../profile.ts";
import { within } from "../../paths.ts";
import { digest } from "../../workflow/hashing.ts";
import { readJson } from "../../workflow/json.ts";
import type { ClientSnapshot } from "../../client/snapshot.ts";
import { VIDEOS_FILE } from "../files.ts";
import {
  extractedVideoSchema,
  guideVideoReference,
  videoFile,
  type ExtractedVideo,
  type GuideVideo,
} from "./model.ts";
import { decodeUsmVideo, parseMpeg1SequenceHeader } from "./usm.ts";

export function videoSourcePath(reference: string): string {
  return `${profile.lifeGuide.videoDirectory}/${guideVideoReference(reference)}`;
}

function videoLinks(videos: readonly GuideVideo[]) {
  const references = new Map<string, string>();
  for (const video of videos) {
    const source = videoSourcePath(video.reference);
    const previous = references.get(video.reference);
    if (previous !== undefined && previous !== source)
      throw new Error(`Conflicting video source ${video.reference}`);
    references.set(video.reference, source);
  }
  return [...references].sort(([left], [right]) => left.localeCompare(right));
}

function* renderVideos(
  videos: readonly GuideVideo[],
  resolvePath: ClientSnapshot["resolvePath"],
): Generator<{ entry: ExtractedVideo; bytes: Buffer }> {
  for (const [reference, source] of videoLinks(videos)) {
    const decoded = decodeUsmVideo(fs.readFileSync(resolvePath(source)));
    const sha256 = digest(decoded.bytes);
    yield {
      entry: {
        reference,
        source,
        file: videoFile(sha256),
        sha256,
        bytes: decoded.bytes.length,
        codec: "mpeg1",
        width: decoded.width,
        height: decoded.height,
        fps: decoded.fps,
        frames: decoded.frames,
      },
      bytes: decoded.bytes,
    };
  }
}

export function exportVideos(options: {
  videos: readonly GuideVideo[];
  resolvePath: ClientSnapshot["resolvePath"];
  work: string;
}): ExtractedVideo[] {
  const directory = path.join(options.work, "videos");
  fs.mkdirSync(directory, { recursive: true });
  const entries: ExtractedVideo[] = [];
  for (const { entry, bytes } of renderVideos(options.videos, options.resolvePath)) {
    const target = within(options.work, entry.file);
    if (fs.existsSync(target)) {
      if (digest(fs.readFileSync(target)) !== entry.sha256)
        throw new Error(`Extracted video file conflict ${entry.file}`);
    } else {
      fs.writeFileSync(target, bytes);
    }
    entries.push(entry);
  }
  assert.equal(
    new Set(entries.map((entry) => entry.reference)).size,
    entries.length,
    "Duplicate video reference",
  );
  return entries;
}

export function verifyVideoManifest(
  directory: string,
  videos: readonly GuideVideo[],
  manifest: readonly ExtractedVideo[],
): void {
  const parsed = extractedVideoSchema.array().parse(manifest);
  assert.equal(
    new Set(parsed.map((entry) => entry.reference)).size,
    parsed.length,
    "Duplicate video manifest reference",
  );
  assert.deepEqual(
    [...new Set(videos.map((entry) => entry.reference))].sort(),
    parsed.map((entry) => entry.reference),
    "Video manifest coverage",
  );
  for (const entry of parsed) {
    assert.equal(entry.source, videoSourcePath(entry.reference), "Video source path");
    const file = within(directory, entry.file);
    if (!fs.existsSync(file)) throw new Error(`Missing extracted video ${entry.file}`);
    const bytes = fs.readFileSync(file);
    assert.equal(bytes.length, entry.bytes, `Extracted video size ${entry.reference}`);
    assert.equal(digest(bytes), entry.sha256, `Extracted video hash ${entry.reference}`);
    const header = parseMpeg1SequenceHeader(bytes);
    assert.deepEqual(
      { width: header.width, height: header.height, fps: header.fps },
      { width: entry.width, height: entry.height, fps: entry.fps },
      `Extracted video header ${entry.reference}`,
    );
  }
}

export function readVideos(directory: string): ExtractedVideo[] {
  return extractedVideoSchema.array().parse(readJson(path.join(directory, VIDEOS_FILE)));
}

export function verifyVideosExport(
  directory: string,
  videos: readonly GuideVideo[],
  resolvePath: ClientSnapshot["resolvePath"],
): void {
  const sealed = readVideos(directory);
  verifyVideoManifest(directory, videos, sealed);
  const expected = renderVideos(videos, resolvePath);
  let count = 0;
  for (const { entry } of expected) {
    assert.deepEqual(entry, sealed[count], `Extracted video mismatch ${entry.reference}`);
    const bytes = fs.readFileSync(within(directory, sealed[count]!.file));
    assert.equal(digest(bytes), entry.sha256, `Extracted video source mismatch ${entry.reference}`);
    count++;
  }
  assert.equal(count, sealed.length, "Extracted video count");
}

export { VIDEOS_FILE };
