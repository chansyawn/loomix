import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test } from "vite-plus/test";
import { digest } from "../../workflow/hashing.ts";
import { writeJson } from "../../workflow/json.ts";
import { VIDEOS_FILE } from "../files.ts";
import {
  exportVideos,
  readVideos,
  verifyVideoManifest,
  verifyVideosExport,
  videoSourcePath,
} from "./export.ts";
import { guideVideoReference, guideVideoUse, videoFile, type GuideVideo } from "./model.ts";
import { mpeg1PictureFrame, mpeg1SequenceHeader, syntheticUsm } from "./fixtures/usm.ts";

function setup(references = ["Tutorial/A_enc.usm", "Tutorial/B_phone_enc.usm"]) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "loomix-videos-"));
  const snapshot = path.join(root, "snapshot");
  const work = path.join(root, "bundle");
  fs.mkdirSync(work, { recursive: true });
  for (const reference of references) {
    const target = path.join(snapshot, videoSourcePath(reference));
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, syntheticUsm({ padding: reference.length % 5 }));
  }
  const videos: GuideVideo[] = references.map((reference, index) => ({
    use: guideVideoUse(index + 1, "keyboard"),
    pageId: index + 1,
    input: "keyboard",
    reference,
    sources: [
      { kind: "table", file: "prepared/ed.obb", table: 725, rowOffset: 1, fields: [1, 14, 15] },
    ],
  }));
  return {
    root,
    snapshot,
    work,
    videos,
    resolvePath: (relative: string) => path.join(snapshot, relative),
    cleanup: () => fs.rmSync(root, { recursive: true, force: true }),
  };
}

test("导出生活指南视频，按引用排序并按内容哈希共享文件", () => {
  const fixture = setup(["Tutorial/B_phone_enc.usm", "Tutorial/A_enc.usm", "Tutorial/C_enc.usm"]);
  const duplicate = path.join(fixture.snapshot, videoSourcePath("Tutorial/C_enc.usm"));
  fs.copyFileSync(path.join(fixture.snapshot, videoSourcePath("Tutorial/A_enc.usm")), duplicate);
  try {
    const manifest = exportVideos({
      videos: fixture.videos,
      resolvePath: fixture.resolvePath,
      work: fixture.work,
    });
    expect(manifest.map((entry) => entry.reference)).toEqual([
      "Tutorial/A_enc.usm",
      "Tutorial/B_phone_enc.usm",
      "Tutorial/C_enc.usm",
    ]);
    expect(manifest[0]).toMatchObject({
      source: videoSourcePath("Tutorial/A_enc.usm"),
      file: videoFile(manifest[0]!.sha256),
      codec: "mpeg1",
      width: 984,
      height: 544,
      fps: 30,
      frames: 3,
    });
    expect(manifest[0]!.file).toBe(manifest[2]!.file);
    expect(fs.statSync(path.join(fixture.work, manifest[0]!.file)).size).toBe(manifest[0]!.bytes);
    writeJson(path.join(fixture.work, VIDEOS_FILE), manifest);
    expect(readVideos(fixture.work)).toEqual(manifest);
    verifyVideoManifest(fixture.work, fixture.videos, manifest);
    verifyVideosExport(fixture.work, fixture.videos, fixture.resolvePath);
  } finally {
    fixture.cleanup();
  }
});

test("多个用途可共享同一视频，来源引用必须与清单一致", () => {
  const fixture = setup(["Tutorial/A_enc.usm"]);
  try {
    const manifest = exportVideos({
      videos: fixture.videos,
      resolvePath: fixture.resolvePath,
      work: fixture.work,
    });
    writeJson(path.join(fixture.work, VIDEOS_FILE), manifest);
    const shared: GuideVideo[] = [
      fixture.videos[0]!,
      {
        ...fixture.videos[0]!,
        use: guideVideoUse(1, "touch"),
        input: "touch",
      },
    ];
    verifyVideoManifest(fixture.work, shared, manifest);
    expect(() => verifyVideoManifest(fixture.work, [], manifest)).toThrow(
      "Video manifest coverage",
    );
    expect(() => verifyVideoManifest(fixture.work, shared, [...manifest, manifest[0]!])).toThrow(
      "Duplicate video manifest reference",
    );
    const other = setup(["Tutorial/B_phone_enc.usm"]);
    try {
      expect(() => verifyVideoManifest(other.work, other.videos, manifest)).toThrow(
        "Video manifest coverage",
      );
    } finally {
      other.cleanup();
    }
  } finally {
    fixture.cleanup();
  }
});

test("文件大小、摘要、序列头或来源变化时报错", () => {
  const fixture = setup();
  try {
    const manifest = exportVideos({
      videos: fixture.videos,
      resolvePath: fixture.resolvePath,
      work: fixture.work,
    });
    writeJson(path.join(fixture.work, VIDEOS_FILE), manifest);
    const first = path.join(fixture.work, manifest[0]!.file);
    const extracted = fs.readFileSync(first);
    fs.writeFileSync(first, "broken");
    expect(() => verifyVideoManifest(fixture.work, fixture.videos, manifest)).toThrow(
      "Extracted video size",
    );
    expect(() => verifyVideosExport(fixture.work, fixture.videos, fixture.resolvePath)).toThrow();
    fs.writeFileSync(first, "x".repeat(manifest[0]!.bytes));
    expect(() => verifyVideoManifest(fixture.work, fixture.videos, manifest)).toThrow(
      "Extracted video hash",
    );
    fs.writeFileSync(first, extracted);
    const wrongHeader = manifest.map((entry, index) =>
      index === 0 ? { ...entry, width: entry.width + 1 } : entry,
    );
    expect(() => verifyVideoManifest(fixture.work, fixture.videos, wrongHeader)).toThrow();
    fs.writeFileSync(
      path.join(fixture.snapshot, videoSourcePath(manifest[0]!.reference)),
      syntheticUsm({
        frames: [
          mpeg1SequenceHeader(),
          mpeg1PictureFrame(0x300, 0x22),
          mpeg1PictureFrame(120, 0x33),
        ],
      }),
    );
    expect(() => verifyVideosExport(fixture.work, fixture.videos, fixture.resolvePath)).toThrow();
    expect(digest(fs.readFileSync(first))).toBe(manifest[0]!.sha256);
  } finally {
    fixture.cleanup();
  }
});

test("拒绝越界引用路径", () => {
  for (const reference of ["../a.usm", "/a.usm", "Tutorial/a.mp4", "Tutorial//a.usm"]) {
    expect(() => videoSourcePath(reference)).toThrow("视频路径异常");
    expect(() => guideVideoReference(reference)).toThrow("视频路径异常");
  }
});
