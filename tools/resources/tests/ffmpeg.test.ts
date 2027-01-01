import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, expect, test } from "vite-plus/test";
import { createFfmpeg, ffmpegVersion, libx264ProbeArgs } from "../src/ffmpeg.ts";

const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) fs.rmSync(root, { recursive: true, force: true });
});

function manager(root: string, platform: string, architecture: string) {
  const downloads: { url: string; sha256: string }[] = [];
  const probes: string[] = [];
  const sample = Buffer.from("x264-sample");
  const instance = createFfmpeg({
    root,
    platform,
    architecture,
    download: async (url, destination, sha256) => {
      downloads.push({ url, sha256 });
      fs.mkdirSync(path.dirname(destination), { recursive: true });
      fs.writeFileSync(destination, "archive");
    },
    extract: async (archive, destination, targetPlatform) => {
      fs.mkdirSync(path.join(destination, "bin"), { recursive: true });
      const binaries =
        targetPlatform === "win32"
          ? ["ffmpeg.exe", "ffprobe.exe"]
          : [path.basename(archive, ".zip")];
      for (const binary of binaries) {
        fs.writeFileSync(path.join(destination, "bin", binary), `${binary}-binary`);
      }
    },
    run: async (executable, args) => {
      const name = path.basename(executable);
      probes.push(`${name} ${args.join(" ")}`);
      if (args[0] === "-version") {
        const tool = name.replace(/\.exe$/, "");
        return {
          stdout: Buffer.from(`${tool} version ${ffmpegVersion} Copyright\nrest\n`),
          stderr: Buffer.alloc(0),
        };
      }
      expect(args).toEqual(libx264ProbeArgs);
      return { stdout: sample, stderr: Buffer.alloc(0) };
    },
  });
  return { instance, downloads, probes, sample };
}

test("按平台下载固定构建，完整校验后复用缓存并探测编码器", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "loomix-ffmpeg-"));
  roots.push(root);
  const first = manager(root, "darwin", "arm64");
  const tools = await first.instance.ensureFfmpeg();
  expect(first.downloads).toHaveLength(2);
  expect(first.downloads.map(({ sha256 }) => sha256)).toEqual([
    "c8ed4c4e6978a03c485edbfe4e0a5dc2380f8a30bba5150531b31b094492d924",
    "fcbe839537485eaee7a7a8bc5cbc0f90d53617e80943e8a5b2e31cb851197ea6",
  ]);
  expect(tools).toMatchObject({
    version: `ffmpeg version ${ffmpegVersion} Copyright`,
    libx264: crypto.createHash("sha256").update(first.sample).digest("hex"),
  });
  expect(tools.identity).toMatch(/^[a-f0-9]{64}$/);
  expect(fs.readFileSync(tools.ffmpeg, "utf8")).toBe("ffmpeg-binary");
  expect(fs.readFileSync(tools.ffprobe, "utf8")).toBe("ffprobe-binary");
  expect(first.probes).toHaveLength(3);

  const cached = manager(root, "darwin", "arm64");
  const reused = await cached.instance.ensureFfmpeg();
  expect(cached.downloads).toHaveLength(0);
  expect(cached.probes).toHaveLength(3);
  expect(reused).toEqual(tools);

  fs.writeFileSync(tools.ffmpeg, "tampered");
  const repaired = manager(root, "darwin", "arm64");
  const rebuilt = await repaired.instance.ensureFfmpeg();
  expect(repaired.downloads).toHaveLength(2);
  expect(rebuilt).toEqual(tools);
  expect(fs.readFileSync(rebuilt.ffmpeg, "utf8")).toBe("ffmpeg-binary");
});

test("Windows 从同一归档提取 ffmpeg 与 ffprobe", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "loomix-ffmpeg-"));
  roots.push(root);
  const win = manager(root, "win32", "x64");
  const tools = await win.instance.ensureFfmpeg();
  expect(win.downloads).toEqual([
    {
      url: "https://www.gyan.dev/ffmpeg/builds/packages/ffmpeg-9.0.2-essentials_build.zip",
      sha256: "60f467265b1e312373dbcd92200c2618a74850f98d3d078e94296bb3fa2047ba",
    },
  ]);
  expect(tools.ffmpeg.endsWith("ffmpeg.exe")).toBe(true);
  expect(tools.ffprobe.endsWith("ffprobe.exe")).toBe(true);
});

test("拒绝不支持的平台和版本不符的工具", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "loomix-ffmpeg-"));
  roots.push(root);
  const unsupported = createFfmpeg({ root, platform: "linux", architecture: "x64" });
  await expect(unsupported.ensureFfmpeg()).rejects.toThrow("Unsupported FFmpeg platform");

  const broken = createFfmpeg({
    root,
    platform: "darwin",
    architecture: "arm64",
    download: async (_url, destination) => {
      fs.mkdirSync(path.dirname(destination), { recursive: true });
      fs.writeFileSync(destination, "archive");
    },
    extract: async (archive, destination) => {
      fs.mkdirSync(destination, { recursive: true });
      const name = path.basename(archive, ".zip");
      fs.writeFileSync(path.join(destination, name), "binary");
    },
    run: async () => ({
      stdout: Buffer.from("ffmpeg version 8.0 Copyright\n"),
      stderr: Buffer.alloc(0),
    }),
  });
  await expect(broken.ensureFfmpeg()).rejects.toThrow("Unexpected FFmpeg version");
  expect(fs.existsSync(path.join(root, "darwin-arm64"))).toBe(true);
  const entries = fs
    .readdirSync(path.join(root, "darwin-arm64"))
    .filter((entry) => !entry.endsWith(".lock"));
  expect(entries).toHaveLength(0);
});
