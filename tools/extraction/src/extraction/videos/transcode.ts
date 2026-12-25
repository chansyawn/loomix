import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import path from "node:path";
import { z } from "zod";

const streamSchema = z.object({
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  avg_frame_rate: z.string().regex(/^[1-9]\d*\/[1-9]\d*$/u),
  nb_frames: z.coerce.number().int().positive(),
  codec_name: z.string(),
  pix_fmt: z.string().optional(),
  nb_read_frames: z.coerce.number().int().positive().optional(),
  duration: z.coerce.number().positive().optional(),
});

const probeSchema = z.object({ streams: z.tuple([streamSchema]) });
type Stream = z.infer<typeof streamSchema>;

function probe(file: string, count = false) {
  const result = execFileSync(
    "ffprobe",
    [
      "-v",
      "quiet",
      ...(count ? ["-count_frames"] : []),
      "-show_entries",
      "stream=width,height,codec_name,pix_fmt,nb_frames,nb_read_frames,avg_frame_rate,duration",
      "-of",
      "json",
      file,
    ],
    { encoding: "utf8" },
  );
  return probeSchema.parse(JSON.parse(result)).streams[0];
}

const width = 980;
const height = 540;
const encoding = [
  "-vf",
  `crop=${width}:${height}:0:0,setsar=1`,
  "-c:v",
  "libx264",
  "-pix_fmt",
  "yuv420p",
  "-crf",
  "18",
  "-preset",
  "medium",
  "-movflags",
  "+faststart",
  "-fps_mode",
  "passthrough",
  "-an",
];

export function videoTools() {
  return {
    ffmpeg: execFileSync("ffmpeg", ["-version"], { encoding: "utf8" }).trim(),
    ffprobe: execFileSync("ffprobe", ["-version"], { encoding: "utf8" }).trim(),
    encoding,
    posterFrame: 0,
  };
}

export function videoInfo(file: string) {
  const stream = probe(file);
  assert.ok(
    (stream.width === 984 && stream.height === 544) ||
      (stream.width === width && stream.height === height),
    `复核生活指南视频有效画面 ${file}`,
  );
  const [num, den] = stream.avg_frame_rate.split("/").map(Number);
  return {
    width,
    height,
    frames: stream.nb_frames,
    rate: stream.avg_frame_rate,
    durationMs: Math.round((stream.nb_frames * 1000 * den) / num),
  };
}
type Info = ReturnType<typeof videoInfo>;

function verifyFrames(actual: Stream, info: Info) {
  assert.equal(actual.nb_read_frames, info.frames, "视频完整解码帧数不符");
  assert.equal(actual.nb_frames, info.frames, "视频标称帧数不符");
  assert.equal(actual.avg_frame_rate, info.rate, "视频帧率不符");
  if (actual.duration !== undefined)
    assert.ok(Math.abs(actual.duration * 1000 - info.durationMs) <= 1, "视频时长不符");
}

export function decodable(file: string) {
  const result = spawnSync("ffmpeg", [
    "-nostdin",
    "-v",
    "quiet",
    "-xerror",
    "-i",
    file,
    "-map",
    "0:v:0",
    "-an",
    "-f",
    "null",
    "-",
  ]);
  if (result.error) throw result.error;
  if (result.signal) throw new Error(`视频解码被中断 ${result.signal}`);
  return result.status === 0;
}

export function verifyVideo(mp4: string, info: Info) {
  const stream = probe(mp4, true);
  verifyFrames(stream, info);
  assert.equal(stream.width, info.width);
  assert.equal(stream.height, info.height);
  assert.equal(stream.codec_name, "h264");
  assert.equal(stream.pix_fmt, "yuv420p");
  assert.ok(stream.duration !== undefined, "MP4 缺少时长");
}

export function transcodeVideo(file: string, info: Info, destination: string) {
  assert.deepEqual(videoInfo(file), info, `导入原片与客户端视频不符 ${file}`);
  verifyFrames(probe(file, true), info);
  const mp4 = path.join(destination, "demo.mp4");
  const poster = path.join(destination, "poster.png");
  const args = ["-nostdin", "-v", "error", "-xerror", "-i"];
  execFileSync("ffmpeg", [...args, file, "-map", "0:v:0", ...encoding, mp4]);
  execFileSync("ffmpeg", [...args, mp4, "-frames:v", "1", poster]);
  verifyVideo(mp4, info);
}
