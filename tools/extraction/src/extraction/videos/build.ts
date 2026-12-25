import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { VideoInventorySchema, type WebsiteVideo } from "@loomix/schema/website-resources";
import { guideVideoIds, type LifeGuide } from "@loomix/schema/life-guide";
import type { ClientSnapshot } from "../../client/snapshot.ts";
import { cacheRoot } from "../../paths.ts";
import { digest } from "../../workflow/hashing.ts";
import { readJson, writeJson } from "../../workflow/json.ts";
import { cachedDirectory } from "../cache.ts";
import type { ImageJob } from "../images/model.ts";
import type { ClientReadRecords } from "../model.ts";
import { inputsFile, type prepareVideoInputs } from "./inputs.ts";
import { transcodeVideo, verifyVideo, videoInfo } from "./transcode.ts";

type Inputs = ReturnType<typeof prepareVideoInputs>;

export async function buildVideos(
  directory: string,
  inputs: Inputs,
  guide: ClientReadRecords["lifeGuide"],
) {
  assert.deepEqual(guide.videos, inputs.references, "生活指南分页视频来源变化");
  const videos: WebsiteVideo[] = [];
  for (const { id, original, available, ...info } of inputs.clips) {
    const { width, height, durationMs } = info;
    const video: WebsiteVideo = { id, width, height, durationMs, media: null };
    videos.push(video);
    if (!available) continue;
    const cache = await cachedDirectory(
      path.join(cacheRoot(), "guide-videos"),
      { id, input: original?.sha256 ?? id, info, tools: inputs.tools },
      async (work) => {
        transcodeVideo(inputs.resolve(directory, id), info, work);
      },
    );
    const output = path.join(directory, "videos", id);
    fs.mkdirSync(output, { recursive: true });
    for (const file of ["demo.mp4", "poster.png"])
      fs.copyFileSync(path.join(cache, file), path.join(output, file));
    const file = fs.readFileSync(path.join(output, "demo.mp4"));
    const sha256 = digest(file);
    const assetId = digest(fs.readFileSync(path.join(output, "poster.png")));
    video.media = {
      sha256,
      bytes: file.length,
      file: `videos/${sha256}.mp4`,
      poster: { assetId, variant: "illustration" },
    };
  }
  writeJson(path.join(directory, "videos/index.json"), videos);
}

export function verifyVideoExport(directory: string, snapshot: ClientSnapshot) {
  const inputs = readJson<Pick<Inputs, "references" | "clips">>(path.join(directory, inputsFile));
  const paths = new Map(inputs.references.map((ref) => [ref.id, ref.path]));
  for (const { id, original, available, ...info } of inputs.clips) {
    const client = snapshot.resolvePath(paths.get(id)!);
    assert.deepEqual(videoInfo(client), info, `生活指南视频规格变化 ${client}`);
    if (original) {
      const file = path.join(directory, "source/life-guide", id + ".mp4");
      assert.deepEqual(videoInfo(file), info, `外部原片规格变化 ${file}`);
    }
    if (available) verifyVideo(path.join(directory, "videos", id, "demo.mp4"), info);
  }
}

export function readVideos(
  directory: string,
  guide: LifeGuide,
  observations: ClientReadRecords["lifeGuide"],
) {
  const ids = guideVideoIds(guide);
  const posters: ImageJob[] = [];
  const videos: WebsiteVideo[] = [];
  const sources: string[] = [];
  if (!ids.length && !fs.existsSync(path.join(directory, inputsFile)))
    return { videos, posters, sources };
  const inputs = readJson<Pick<Inputs, "references" | "clips">>(path.join(directory, inputsFile));
  assert.deepEqual(inputs.references, observations.videos, "视频与分页来源不一致");
  assert.deepEqual(
    inputs.clips.map(({ id }) => id),
    ids,
    "视频输入与分页引用不一致",
  );
  sources.push(inputsFile);
  videos.push(...VideoInventorySchema.parse(readJson(path.join(directory, "videos/index.json"))));
  assert.deepEqual(
    videos.map(({ id }) => id),
    ids,
    "视频产物与分页引用不一致",
  );
  const seen = new Set<string>();
  for (const [index, video] of videos.entries()) {
    const { id, width, height, durationMs, available, original } = inputs.clips[index]!;
    if (original) {
      assert.ok(available && original.videoId === id, `外部原片映射不符 ${id}`);
      const file = `source/life-guide/${id}.mp4`;
      assert.equal(digest(fs.readFileSync(path.join(directory, file))), original.sha256);
      sources.push(file);
    }
    const { media, ...metadata } = video;
    assert.deepEqual(metadata, { id, width, height, durationMs });
    assert.equal(Boolean(media), available, `视频处理结果不符 ${id}`);
    if (!media) continue;
    const bytes = fs.readFileSync(path.join(directory, "videos", id, "demo.mp4"));
    assert.equal(digest(bytes), media.sha256);
    assert.equal(bytes.length, media.bytes);
    const file = `videos/${id}/poster.png`;
    const sha256 = digest(fs.readFileSync(path.join(directory, file)));
    assert.deepEqual(media.poster, { assetId: sha256, variant: "illustration" });
    if (seen.has(sha256)) continue;
    seen.add(sha256);
    posters.push({ ...media.poster, original: { object: sha256, file, sha256, width, height } });
  }
  return { videos, posters, sources };
}
