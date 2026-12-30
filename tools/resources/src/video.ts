import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type { WebsiteVideo } from "@loomix/schema/website-resources";
import { z } from "zod";
import { ensureFfmpeg } from "./ffmpeg.ts";

const probe = promisify(execFile);
const metadata = z.object({
  streams: z.tuple([
    z.object({
      codec_name: z.literal("h264"),
      pix_fmt: z.literal("yuv420p"),
      width: z.number(),
      height: z.number(),
      duration: z.coerce.number().positive(),
      nb_frames: z.coerce.number().int().positive(),
      nb_read_frames: z.coerce.number().int().positive(),
    }),
  ]),
});

// 只检查打包器生成的普通短片，按顶层 box 边界确认 moov 位于媒体数据之前。
function hasFastStart(bytes: Buffer) {
  if (bytes.toString("ascii", 4, 8) !== "ftyp") return false;
  let hasMovie = false;
  let hasData = false;
  for (let offset = 0; offset < bytes.length;) {
    if (offset + 8 > bytes.length) return false;
    const size = bytes.readUInt32BE(offset);
    if (size < 8 || offset + size > bytes.length) return false;
    const type = bytes.toString("ascii", offset + 4, offset + 8);
    if (type === "moov") hasMovie = true;
    if (type === "mdat") {
      if (!hasMovie) return false;
      hasData = true;
    }
    offset += size;
  }
  return hasData;
}

export async function verifyMp4(file: string, bytes: Buffer, video: WebsiteVideo) {
  if (!hasFastStart(bytes)) throw new Error(`MP4 容器无效或未启用 faststart：${file}`);
  const { ffprobe } = await ensureFfmpeg();
  const { stdout, stderr } = await probe(ffprobe, [
    "-v",
    "error",
    "-count_frames",
    "-show_entries",
    "stream=codec_name,pix_fmt,width,height,duration,nb_frames,nb_read_frames",
    "-of",
    "json",
    file,
  ]);
  const {
    streams: [stream],
  } = metadata.parse(JSON.parse(stdout));
  if (
    stderr ||
    stream.width !== video.width ||
    stream.height !== video.height ||
    stream.nb_frames !== stream.nb_read_frames ||
    Math.round(stream.duration * 1000) !== video.durationMs
  )
    throw new Error(`MP4 视频解码或元数据校验失败：${file} ${stderr}`);
}
