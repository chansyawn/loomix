import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, expect, test } from "vite-plus/test";
import { digest } from "../../workflow/hashing.ts";
import { writeJson } from "../../workflow/json.ts";
import { VIDEOS_FILE } from "../files.ts";
import {
  exportVideos,
  guideMediaFile,
  readVideos,
  verifyVideoManifest,
  verifyVideosExport,
  videoSourcePath,
} from "./export.ts";
import { guideVideoUse, type GuideVideo } from "./model.ts";

const fixtures: string[] = [];
afterEach(() => {
  for (const root of fixtures.splice(0)) fs.rmSync(root, { recursive: true, force: true });
});

function fixture() {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "loomix-videos-"));
  fixtures.push(work);
  const originals = path.join(work, "media");
  fs.mkdirSync(originals);
  const bytes = Buffer.from("000001b33d822015000001000001000001000002", "hex");
  const sha256 = digest(bytes);
  const file = path.join(originals, `${sha256}.m1v`);
  fs.writeFileSync(file, bytes);
  const references = ["Tutorial/A.usm", "Tutorial/B_phone.usm"];
  const videos: GuideVideo[] = references.map((reference, index) => ({
    use: guideVideoUse(index + 1, "keyboard"),
    pageId: index + 1,
    input: "keyboard",
    reference,
    sources: [
      { kind: "table", file: "prepared/ed.obb", table: 725, rowOffset: 1, fields: [1, 14, 15] },
    ],
  }));
  const sourceHash = (source: string) => digest(source);
  writeJson(
    path.join(work, "source", guideMediaFile),
    references.map((reference) => ({
      reference,
      sourceSha256: sourceHash(videoSourcePath(reference)),
      sha256,
    })),
  );
  return { work, originals, file, videos, sourceHash };
}

test("指南分页、不同设备和多个来源引用可以共用一份原片", () => {
  const input = fixture();
  const { work, videos, sourceHash } = input;
  const shared = [
    ...videos,
    { ...videos[0]!, input: "touch" as const, use: guideVideoUse(1, "touch") },
  ];
  const manifest = exportVideos({ ...input, videos: shared });
  expect(manifest).toHaveLength(2);
  expect(manifest[0]).toMatchObject({
    codec: "mpeg1",
    width: 984,
    height: 544,
    fps: 30,
    frames: 2,
  });
  expect(fs.readdirSync(path.join(work, "videos"))).toHaveLength(1);
  writeJson(path.join(work, VIDEOS_FILE), manifest);
  fs.rmSync(input.originals, { recursive: true });
  verifyVideosExport(work, shared, sourceHash);
  expect(readVideos(work)).toEqual(manifest);
  expect(() => verifyVideoManifest(work, [], manifest)).toThrow("视频引用已变化");
  expect(() => verifyVideosExport(work, videos, () => undefined)).toThrow("视频来源已变化");
  expect(() => verifyVideoManifest(work, videos, [...manifest, manifest[0]!])).toThrow("清单不符");
  manifest[0]!.width++;
  expect(() => verifyVideoManifest(work, videos, manifest)).toThrow("清单不符");
});

test("拒绝已变更的客户端来源、残缺原片与损坏的封存文件", () => {
  const input = fixture();
  expect(() => exportVideos({ ...input, sourceHash: () => digest("changed") })).toThrow(
    "视频来源已变化",
  );
  const manifest = exportVideos(input);
  fs.truncateSync(path.join(input.work, manifest[0]!.file), 8);
  expect(() => verifyVideoManifest(input.work, input.videos, manifest)).toThrow("原片摘要不符");
  fs.truncateSync(input.file, 0);
  expect(() => exportVideos(input)).toThrow("原片摘要不符");
  fs.unlinkSync(input.file);
  expect(() => exportVideos(input)).toThrow("缺少生活指南原片");
});

test("拒绝越界视频引用", () => {
  for (const reference of ["../a.usm", "/a.usm", "Tutorial/a.mp4", "Tutorial//a.usm"]) {
    expect(() => videoSourcePath(reference)).toThrow("视频路径异常");
  }
});
