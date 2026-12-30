import { spawn } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { z } from "zod";
import { readEnvironment } from "./environment.ts";
import { withLock } from "./lock.ts";

export const ffmpegVersion = "9.0.2";

// 固定到具体版本和构建的官方分发归档。FFmpeg 为 GPL-3.0 构建，仅在使用时下载到共享缓存，不随仓库分发。
interface ReleaseArchive {
  name: string;
  url: string;
  sha256: string;
  binaries: readonly string[];
}

const releases: Readonly<Record<string, readonly ReleaseArchive[]>> = {
  "darwin-arm64": [
    {
      name: "ffmpeg",
      url: "https://ffmpeg.martin-riedl.de/download/macos/arm64/1789931890_9.0.2/ffmpeg.zip",
      sha256: "c8ed4c4e6978a03c485edbfe4e0a5dc2380f8a30bba5150531b31b094492d924",
      binaries: ["ffmpeg"],
    },
    {
      name: "ffprobe",
      url: "https://ffmpeg.martin-riedl.de/download/macos/arm64/1789931890_9.0.2/ffprobe.zip",
      sha256: "fcbe839537485eaee7a7a8bc5cbc0f90d53617e80943e8a5b2e31cb851197ea6",
      binaries: ["ffprobe"],
    },
  ],
  "darwin-x64": [
    {
      name: "ffmpeg",
      url: "https://ffmpeg.martin-riedl.de/download/macos/amd64/1789931006_9.0.2/ffmpeg.zip",
      sha256: "7c6b4125b191cbf773832dc51f424cf2b6bb7da43007d1e066f95909e47cacd4",
      binaries: ["ffmpeg"],
    },
    {
      name: "ffprobe",
      url: "https://ffmpeg.martin-riedl.de/download/macos/amd64/1789931006_9.0.2/ffprobe.zip",
      sha256: "2322438ed2f6319a691291b247d09c69dcaa3a982460d1f269a7e1af335cfdfd",
      binaries: ["ffprobe"],
    },
  ],
  "win32-x64": [
    {
      name: "ffmpeg",
      url: "https://www.gyan.dev/ffmpeg/builds/packages/ffmpeg-9.0.2-essentials_build.zip",
      sha256: "60f467265b1e312373dbcd92200c2618a74850f98d3d078e94296bb3fa2047ba",
      binaries: ["ffmpeg.exe", "ffprobe.exe"],
    },
  ],
};

export const libx264ProbeArgs = [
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
];

export interface FfmpegTools {
  ffmpeg: string;
  ffprobe: string;
  version: string;
  libx264: string;
  identity: string;
}

export interface FfmpegOptions {
  root?: string;
  platform?: string;
  architecture?: string;
  download?: (url: string, destination: string, sha256: string) => Promise<void>;
  extract?: (archive: string, destination: string, platform: string) => Promise<void>;
  run?: (executable: string, args: string[]) => Promise<{ stdout: Buffer; stderr: Buffer }>;
}

export interface FfmpegManager {
  ensureFfmpeg: () => Promise<FfmpegTools>;
}

const markerSchema = z.strictObject({
  key: z.string(),
  version: z.literal(ffmpegVersion),
  outputs: z
    .array(
      z.object({ path: z.string(), sha256: z.string(), bytes: z.number().int().nonnegative() }),
    )
    .nonempty(),
});

const outputFiles = (platform: string): ["ffmpeg.exe" | "ffmpeg", "ffprobe.exe" | "ffprobe"] =>
  platform === "win32" ? ["ffmpeg.exe", "ffprobe.exe"] : ["ffmpeg", "ffprobe"];

export function runtimeIdentifier(platform: string, architecture: string): string {
  const rid = `${platform}-${architecture}`;
  if (!releases[rid]) throw new Error(`Unsupported FFmpeg platform: ${platform}/${architecture}`);
  return rid;
}

function digest(value: object | string | Uint8Array): string {
  return crypto
    .createHash("sha256")
    .update(
      value instanceof Uint8Array
        ? value
        : typeof value === "string"
          ? value
          : JSON.stringify(value),
    )
    .digest("hex");
}

function errorCode(error: unknown): string | undefined {
  return error instanceof Error && "code" in error && typeof error.code === "string"
    ? error.code
    : undefined;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function defaultCacheRoot(): string {
  const configured = readEnvironment().LOOMIX_DATA_ROOT;
  if (!configured) throw new Error("请在仓库根目录 .env 中填写 LOOMIX_DATA_ROOT 绝对路径");
  if (!path.isAbsolute(configured)) throw new Error("LOOMIX_DATA_ROOT must be an absolute path");
  return path.join(path.resolve(configured), "cache", "ffmpeg");
}

function runCommand(
  executable: string,
  args: string[],
  env?: NodeJS.ProcessEnv,
): Promise<{ stdout: Buffer; stderr: Buffer }> {
  return new Promise((resolve, reject) => {
    const child = spawn(executable, args, { stdio: ["ignore", "pipe", "pipe"], env });
    const stdout: Buffer[] = [];
    const stderr: Buffer[] = [];
    child.stdout.on("data", (chunk: Buffer) => stdout.push(chunk));
    child.stderr.on("data", (chunk: Buffer) => stderr.push(chunk));
    child.on("error", reject);
    child.on("close", (code, signal) => {
      if (code === 0) {
        resolve({ stdout: Buffer.concat(stdout), stderr: Buffer.concat(stderr) });
        return;
      }
      reject(
        new Error(
          `Command failed (${code ?? signal}): ${executable} ${args.join(" ")}\n${Buffer.concat(stderr).toString("utf8").trim()}`,
        ),
      );
    });
  });
}

async function downloadFile(url: string, destination: string, sha256: string): Promise<void> {
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  const partial = `${destination}.${crypto.randomUUID()}.partial`;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(15 * 60_000) });
    if (!response.ok || !response.body)
      throw new Error(
        `Download failed (${response.status}): ${url}; pinned build artifacts may have expired`,
      );
    const hash = crypto.createHash("sha256");
    await pipeline(
      Readable.fromWeb(response.body as unknown as Parameters<typeof Readable.fromWeb>[0]),
      new Transform({
        transform(chunk, _encoding, callback) {
          hash.update(chunk);
          callback(null, chunk);
        },
      }),
      fs.createWriteStream(partial, { flags: "wx" }),
    );
    if (hash.digest("hex") !== sha256.toLowerCase()) throw new Error(`Checksum mismatch: ${url}`);
    fs.renameSync(partial, destination);
  } finally {
    fs.rmSync(partial, { force: true });
  }
}

async function extractArchive(archive: string, destination: string, platform: string) {
  fs.mkdirSync(destination, { recursive: true });
  if (platform === "win32") {
    // 通过环境传递路径，避免把本地路径插入 PowerShell 代码。
    await runCommand(
      "powershell.exe",
      [
        "-NoProfile",
        "-NonInteractive",
        "-Command",
        "$ErrorActionPreference = 'Stop'; Expand-Archive -LiteralPath $env:LOOMIX_FFMPEG_ARCHIVE -DestinationPath $env:LOOMIX_FFMPEG_DESTINATION",
      ],
      {
        ...process.env,
        LOOMIX_FFMPEG_ARCHIVE: archive,
        LOOMIX_FFMPEG_DESTINATION: destination,
      },
    );
  } else {
    await runCommand("unzip", ["-q", "-o", archive, "-d", destination]);
  }
}

async function hashFile(file: string): Promise<{ path: string; sha256: string; bytes: number }> {
  const hash = crypto.createHash("sha256");
  let bytes = 0;
  for await (const chunk of fs.createReadStream(file, { highWaterMark: 1024 * 1024 })) {
    const data = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    hash.update(data);
    bytes += data.length;
  }
  return { path: file, sha256: hash.digest("hex"), bytes };
}

function filesWithin(root: string): string[] {
  if (fs.lstatSync(root).isSymbolicLink()) throw new Error(`Refusing symbolic link: ${root}`);
  const result: string[] = [];
  function visit(directory: string) {
    for (const name of fs.readdirSync(directory).sort()) {
      const file = path.join(directory, name);
      const stat = fs.lstatSync(file);
      if (stat.isSymbolicLink()) throw new Error(`Refusing symbolic link: ${file}`);
      if (stat.isDirectory()) visit(file);
      else if (stat.isFile()) result.push(path.relative(root, file).split(path.sep).join("/"));
      else throw new Error(`Not a regular file: ${file}`);
    }
  }
  visit(root);
  return result;
}

async function inventory(root: string): Promise<{ path: string; sha256: string; bytes: number }[]> {
  const result = [];
  for (const file of filesWithin(root)) {
    const hashed = await hashFile(path.join(root, file));
    result.push({ path: file, sha256: hashed.sha256, bytes: hashed.bytes });
  }
  return result;
}

async function verifyFiles(
  root: string,
  outputs: readonly { path: string; sha256: string; bytes: number }[],
): Promise<void> {
  for (const output of outputs) {
    if (path.isAbsolute(output.path) || output.path.split("/").includes(".."))
      throw new Error(`Unsafe output path: ${output.path}`);
    const file = path.join(root, output.path);
    if (!fs.lstatSync(file).isFile()) throw new Error(`Not a regular output: ${file}`);
    const actual = await hashFile(file);
    if (actual.sha256 !== output.sha256 || actual.bytes !== output.bytes)
      throw new Error(`Hash mismatch: ${file}`);
  }
}

function findBinary(root: string, name: string): string {
  const matches: string[] = [];
  function visit(directory: string) {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const file = path.join(directory, entry.name);
      if (entry.isSymbolicLink())
        throw new Error(`Refusing symbolic link in FFmpeg archive: ${file}`);
      if (entry.isDirectory()) visit(file);
      else if (entry.isFile() && entry.name === name) matches.push(file);
    }
  }
  visit(root);
  if (matches.length !== 1)
    throw new Error(`Expected one ${name} in FFmpeg archive, found ${matches.length}`);
  return matches[0]!;
}

function atomicJson(file: string, value: object): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temporary = `${file}.${crypto.randomUUID()}.tmp`;
  try {
    fs.writeFileSync(temporary, JSON.stringify(value, null, 2) + "\n", { flag: "wx" });
    fs.renameSync(temporary, file);
  } finally {
    fs.rmSync(temporary, { force: true });
  }
}

function firstLine(text: Buffer): string {
  return text.toString("utf8").split(/\r?\n/, 1)[0]?.trim() ?? "";
}

function matchesVersion(tool: "ffmpeg" | "ffprobe", line: string): boolean {
  const prefix = `${tool} version ${ffmpegVersion}`;
  if (!line.startsWith(prefix)) return false;
  const next = line[prefix.length];
  return next === undefined || next === "-" || next === " ";
}

// 平台准备与进程执行的替换点仅供模块测试使用，任务通过 ffmpeg.ts 导出的默认实例调用。
export function createFfmpeg({
  root,
  platform = process.platform,
  architecture = process.arch,
  download = downloadFile,
  extract = extractArchive,
  run = runCommand,
}: FfmpegOptions = {}): FfmpegManager {
  let pending: Promise<FfmpegTools> | undefined;

  async function probe(base: string, binaries: ReturnType<typeof outputFiles>) {
    const ffmpeg = path.join(base, binaries[0]);
    const ffprobe = path.join(base, binaries[1]);
    const version = firstLine((await run(ffmpeg, ["-version"])).stdout);
    if (!matchesVersion("ffmpeg", version))
      throw new Error(`Unexpected FFmpeg version: ${version || "empty output"}`);
    const probeVersion = firstLine((await run(ffprobe, ["-version"])).stdout);
    if (!matchesVersion("ffprobe", probeVersion))
      throw new Error(`Unexpected ffprobe version: ${probeVersion || "empty output"}`);
    const sample = await run(ffmpeg, libx264ProbeArgs);
    if (!sample.stdout.length) throw new Error("FFmpeg libx264 probe produced no output");
    return { version, libx264: digest(sample.stdout) };
  }

  async function initialize(): Promise<FfmpegTools> {
    const cache = root ?? defaultCacheRoot();
    const rid = runtimeIdentifier(platform, architecture);
    const archives = releases[rid]!;
    const binaries = outputFiles(platform);
    const key = digest({ version: ffmpegVersion, rid, archives }).slice(0, 24);
    const directory = path.join(cache, rid, key);
    const work = `${directory}.work`;
    const staging = `${directory}.staging`;
    const logFile = path.join(cache, "logs", `${rid}-${key}.log`);
    const toolsAt = (
      base: string,
      probed: { version: string; libx264: string },
      identity: string,
    ) => ({
      ffmpeg: path.join(base, binaries[0]),
      ffprobe: path.join(base, binaries[1]),
      ...probed,
      identity,
    });
    return withLock(`${directory}.lock`, async () => {
      try {
        const readyFile = path.join(directory, "ready.json");
        const readyText = fs.readFileSync(readyFile, "utf8");
        const marker = markerSchema.parse(JSON.parse(readyText));
        if (marker.key !== key) throw new Error("FFmpeg identity mismatch");
        if (
          JSON.stringify(marker.outputs.map((entry) => entry.path).sort()) !==
          JSON.stringify([...binaries].sort())
        )
          throw new Error("FFmpeg output inventory mismatch");
        await verifyFiles(directory, marker.outputs);
        const actualFiles = filesWithin(directory).filter((file) => file !== "ready.json");
        if (JSON.stringify(actualFiles.sort()) !== JSON.stringify([...binaries].sort()))
          throw new Error("FFmpeg output inventory changed");
        const probed = await probe(directory, binaries);
        return toolsAt(directory, probed, digest(readyText));
      } catch (error) {
        if (errorCode(error) !== "ENOENT")
          console.error(`FFmpeg cache needs preparation; see ${logFile}`);
      }
      console.error(`Preparing FFmpeg ${ffmpegVersion} (${rid}); see ${logFile}`);
      fs.rmSync(staging, { recursive: true, force: true });
      fs.mkdirSync(staging, { recursive: true });
      fs.rmSync(work, { recursive: true, force: true });
      fs.mkdirSync(work, { recursive: true });
      try {
        for (const archive of archives) {
          const file = path.join(work, `${archive.name}.zip`);
          const unpacked = path.join(work, `unpacked-${archive.name}`);
          await download(archive.url, file, archive.sha256);
          await extract(file, unpacked, platform);
          for (const binary of archive.binaries) {
            const target = path.join(staging, binary);
            fs.copyFileSync(findBinary(unpacked, binary), target);
            if (platform !== "win32") fs.chmodSync(target, 0o755);
          }
        }
        const actualFiles = filesWithin(staging).sort();
        if (JSON.stringify(actualFiles) !== JSON.stringify([...binaries].sort()))
          throw new Error("FFmpeg archive did not produce the expected binaries");
        const probed = await probe(staging, binaries);
        atomicJson(path.join(staging, "ready.json"), {
          key,
          version: ffmpegVersion,
          outputs: await inventory(staging),
        });
        const previous = `${directory}.previous`;
        fs.rmSync(previous, { recursive: true, force: true });
        if (fs.existsSync(directory)) fs.renameSync(directory, previous);
        try {
          fs.renameSync(staging, directory);
        } catch (error) {
          if (fs.existsSync(previous)) fs.renameSync(previous, directory);
          throw error;
        }
        fs.rmSync(previous, { recursive: true, force: true });
        const readyText = fs.readFileSync(path.join(directory, "ready.json"), "utf8");
        return toolsAt(directory, probed, digest(readyText));
      } catch (cause) {
        fs.rmSync(staging, { recursive: true, force: true });
        throw new Error(`FFmpeg initialization failed; see ${logFile}: ${errorMessage(cause)}`, {
          cause,
        });
      } finally {
        fs.rmSync(work, { recursive: true, force: true });
      }
    });
  }

  function ensure() {
    pending ??= initialize().catch((error) => {
      pending = undefined;
      throw error;
    });
    return pending;
  }

  return { ensureFfmpeg: ensure };
}

export const { ensureFfmpeg } = createFfmpeg();
