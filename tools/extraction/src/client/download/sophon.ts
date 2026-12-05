import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { within } from "../../paths.ts";
import { clientVersionPattern } from "../versions.ts";
import { fetchBytes } from "./dispatch.ts";
import { forEachFile, matches, stageFile, validateEntry } from "./files.ts";
import type { ClientSnapshot } from "../snapshot.ts";
import { Message } from "./protobuf.ts";
import { fetchPayload, installBaseFile, type BaseFile } from "./sophon-transfer.ts";

const launcher =
  "https://hyp-api.mihoyo.com/hyp/hyp-connect/api/getGameBranches?launcher_id=jGHBHlcOq1";
const buildEndpoint = "https://api-takumi.mihoyo.com/downloader/sophon_chunk/api/getBuild";
const md5 = z.string().regex(/^[a-f0-9]{32}$/);
const size = z
  .union([z.number(), z.string().regex(/^\d+$/)])
  .transform(Number)
  .pipe(z.number().int().nonnegative());
const flag = z.union([z.boolean(), z.literal(0), z.literal(1)]).transform(Boolean);
const source = z.object({
  url_prefix: z.url({ protocol: /^https$/ }),
  url_suffix: z.string(),
  compression: flag,
  encryption: flag,
  password: z.string(),
});
const branches = z.object({
  game_branches: z.array(
    z.object({
      game: z.object({ biz: z.string() }),
      main: z.unknown(),
    }),
  ),
});
const mainBranch = z.object({
  package_id: z.string().min(1),
  branch: z.string().min(1),
  password: z.string(),
});
const packSchema = z.object({
  matching_field: z.string(),
  manifest: z.object({
    id: z.string(),
    checksum: md5,
    compressed_size: size,
    uncompressed_size: size,
  }),
  manifest_download: source,
  chunk_download: source,
  stats: z.object({ file_count: size, uncompressed_size: size, chunk_count: size }),
});
const buildSchema = z.object({
  tag: z.string().regex(new RegExp(`^${clientVersionPattern}$`)),
  build_id: z.string().min(1),
  manifests: z.array(packSchema),
});

async function launcherData(url: URL | string) {
  const envelope = z
    .object({ retcode: z.number(), data: z.unknown() })
    .parse(JSON.parse((await fetchBytes(url)).toString()));
  if (envelope.retcode !== 0) throw new Error(`Launcher returned ${envelope.retcode}`);
  return envelope.data;
}

async function currentBuild() {
  const { game_branches } = branches.parse(await launcherData(launcher));
  const branch = mainBranch.parse(game_branches.find(({ game }) => game.biz === "hyg_cn")?.main);
  const url = new URL(buildEndpoint);
  url.search = new URLSearchParams(branch).toString();
  return buildSchema.parse(await launcherData(url));
}

function readFileRecord(record: Message, source: BaseFile["source"]): BaseFile {
  const file = { path: record.text(1), bytes: record.integer(4, 0), md5: record.text(5) };
  validateEntry(file);
  if (record.integer(3, 0) !== 0) throw new Error(`Unsupported Sophon file flags: ${file.path}`);
  const chunks = record
    .messages(2)
    .map((chunk) => ({
      id: chunk.text(1),
      md5: md5.parse(chunk.text(2)),
      offset: chunk.integer(3, 0),
      compressedBytes: chunk.integer(4, 0),
      bytes: chunk.integer(5, 0),
      compressedMd5: md5.optional().parse(chunk.text(7, "") || undefined),
    }))
    .sort((left, right) => left.offset - right.offset);
  let end = 0;
  for (const chunk of chunks) {
    if (chunk.offset !== end) throw new Error(`Invalid Sophon chunk offset: ${file.path}`);
    end += chunk.bytes;
  }
  if (end !== file.bytes) throw new Error(`Invalid Sophon file size: ${file.path}`);
  return { ...file, chunks, source };
}

async function readPack(pack: z.infer<typeof packSchema>, work: string): Promise<BaseFile[]> {
  const { manifest, stats, chunk_download, manifest_download } = pack;
  if ([chunk_download, manifest_download].some((info) => info.encryption || info.password))
    throw new Error(`Unsupported encrypted Sophon pack: ${pack.matching_field}`);
  const cached = within(work, `manifests/${manifest.checksum}`);
  const entry = { path: manifest.id, bytes: manifest.uncompressed_size, md5: manifest.checksum };
  if (!(await matches(entry, cached))) {
    const raw = await fetchPayload(manifest_download, {
      ...entry,
      id: manifest.id,
      compressedBytes: manifest.compressed_size,
    });
    await stageFile(entry, cached, (temporary) => fs.promises.writeFile(temporary, raw));
  }
  const records = new Message(fs.readFileSync(cached)).messages(1);
  const files = records.map((record) => readFileRecord(record, chunk_download));
  if (
    !files.length ||
    files.length !== stats.file_count ||
    files.reduce((sum, file) => sum + file.bytes, 0) !== stats.uncompressed_size ||
    files.reduce((sum, file) => sum + file.chunks.length, 0) !== stats.chunk_count
  )
    throw new Error(`Sophon manifest totals differ: ${pack.matching_field}`);
  return files;
}

export async function prepareBase(work: string) {
  const build = await currentBuild();
  const entries = new Map<string, BaseFile>();
  const packs: Record<string, { files: number; bytes: number; manifest_md5: string }> = {};
  for (const category of ["game", "zh-cn"]) {
    const selected = build.manifests.filter((item) => item.matching_field === category);
    if (selected.length !== 1) throw new Error(`Expected one Sophon manifest: ${category}`);
    const pack = selected[0]!;
    for (const entry of await readPack(pack, work)) {
      const key = entry.path.toLowerCase();
      const previous = entries.get(key);
      if (
        previous &&
        (previous.path !== entry.path ||
          previous.md5 !== entry.md5 ||
          previous.bytes !== entry.bytes)
      )
        throw new Error(`Conflicting Sophon records: ${entry.path}`);
      entries.set(key, entry);
    }
    packs[category] = {
      files: pack.stats.file_count,
      bytes: pack.stats.uncompressed_size,
      manifest_md5: pack.manifest.checksum,
    };
  }
  return { entries, info: { tag: build.tag, build: build.build_id, packs } };
}

export async function installBase(
  base: Awaited<ReturnType<typeof prepareBase>>,
  game: string,
  work: string,
  bootstrap: string,
  jobs: number,
  previous?: ClientSnapshot,
) {
  const { entries, info } = base;
  const partials = within(work, "base-partials");
  let downloadedBytes = 0;
  let completed = 0;
  let lastProgress = Date.now();
  console.log(`正在同步基础包 ${info.tag}，共 ${entries.size} 个文件`);
  await forEachFile(entries.values(), jobs, async (entry) => {
    const source = entry.path === configAsset ? bootstrap : previous?.resolvePath(entry.path);
    const bytes = await installBaseFile(entry, game, partials, source);
    downloadedBytes += bytes;
    completed++;
    if (Date.now() - lastProgress >= 15_000) {
      console.log(`基础包已校验 ${completed}/${entries.size} 个文件`);
      lastProgress = Date.now();
    }
  });
  const launcherFiles = {
    "config.ini": `[General]\ngame_version=${info.tag}\nsophon_install_mode=CATEGORY_SCENARIO_FULL\n`,
    "PetitPlanet_Data/Persistent/audio_lang": "Chinese\n",
  };
  const temporary = within(work, "launcher-metadata.tmp");
  for (const [name, content] of Object.entries(launcherFiles)) {
    if (entries.has(name.toLowerCase())) continue;
    const target = within(game, name);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(temporary, content);
    fs.renameSync(temporary, target);
  }
  console.log(`基础包校验通过，共 ${entries.size} 个文件`);
  return downloadedBytes;
}

export const configAsset = "PetitPlanet_Data/sharedassets0.assets";
