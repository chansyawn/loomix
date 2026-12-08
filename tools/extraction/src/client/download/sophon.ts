import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { within } from "../../paths.ts";
import { digest } from "../../workflow/hashing.ts";
import { errorMessage } from "../../workflow/errors.ts";
import { clientLayout, clientVersionPattern } from "../versions.ts";
import { fetchBytes } from "./dispatch.ts";
import { checkBytes } from "./files.ts";
import { forEachConcurrent } from "../../workflow/concurrency.ts";
import type { ClientSnapshot } from "../snapshot.ts";
import { assertManifestHash, basePackSchema, type BasePack } from "./release.ts";
import { readSophonManifest } from "./sophon-manifest.ts";
import { fetchSophonBytes, installBaseFile, sophonUrl, type BaseFile } from "./sophon-transfer.ts";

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

async function resolvePack(pack: z.infer<typeof packSchema>) {
  const { manifest, stats, chunk_download, manifest_download } = pack;
  if ([chunk_download, manifest_download].some((info) => info.encryption || info.password))
    throw new Error(`Unsupported encrypted Sophon pack: ${pack.matching_field}`);
  const url = sophonUrl(manifest_download.url_prefix, manifest.id, manifest_download.url_suffix);
  const transfer = {
    compression: manifest_download.compression,
    bytes: manifest.uncompressed_size,
    compressedBytes: manifest.compressed_size,
  };
  const raw = await fetchSophonBytes(url, transfer, (data) =>
    checkBytes(data, { bytes: transfer.bytes, md5: manifest.checksum }, manifest.id),
  );
  const locked = basePackSchema.parse({
    manifest: { url: url.href, ...transfer, sha256: digest(raw) },
    chunks: {
      urlPrefix: chunk_download.url_prefix,
      ...(chunk_download.url_suffix && { urlSuffix: chunk_download.url_suffix }),
      compression: chunk_download.compression,
    },
  });
  const files = readSophonManifest(raw).map((file) => ({
    ...file,
    source: locked.chunks,
  }));
  if (
    !files.length ||
    files.length !== stats.file_count ||
    files.reduce((sum, file) => sum + file.bytes, 0) !== stats.uncompressed_size ||
    files.reduce((sum, file) => sum + file.chunks.length, 0) !== stats.chunk_count
  )
    throw new Error(`Sophon manifest totals differ: ${pack.matching_field}`);
  return { files, pack: locked };
}

export async function resolveBase() {
  const build = await currentBuild();
  function getPack(category: "game" | "zh-cn") {
    const packs = build.manifests.filter((pack) => pack.matching_field === category);
    if (packs.length !== 1) throw new Error(`Expected one Sophon manifest: ${category}`);
    return resolvePack(packs[0]!);
  }
  const [game, voice] = await Promise.all([getPack("game"), getPack("zh-cn")]);
  const entries = combineBaseFiles([game.files, voice.files]);
  const config = entries.get(configAsset.toLowerCase());
  if (!config) throw new Error(`Missing GameConfig asset: ${configAsset}`);
  return {
    gameVersion: build.tag,
    buildId: build.build_id,
    base: { game: game.pack, "zh-cn": voice.pack },
    config,
  };
}

function combineBaseFiles(packs: readonly BaseFile[][]): Map<string, BaseFile> {
  const entries = new Map<string, BaseFile>();
  for (const files of packs) {
    for (const entry of files) {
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
  }
  return entries;
}

export async function loadBaseFiles(base: { game: BasePack; "zh-cn": BasePack }) {
  const packs = await Promise.all(
    Object.entries(base).map(async ([name, { manifest, chunks }]) => {
      const raw = await fetchSophonBytes(new URL(manifest.url), manifest, (data) =>
        assertManifestHash(data, manifest.sha256, `Sophon ${name} manifest`),
      );
      return readSophonManifest(raw).map((file) => ({ ...file, source: chunks }));
    }),
  );
  return combineBaseFiles(packs);
}

export async function installBase(
  entries: ReadonlyMap<string, BaseFile>,
  gameVersion: string,
  game: string,
  work: string,
  jobs: number,
  previous?: ClientSnapshot,
): Promise<void> {
  const partials = within(work, "base-partials");
  let completed = 0;
  let lastProgress = Date.now();
  console.log(`正在下载基础包 ${gameVersion}，共 ${entries.size} 个文件`);
  await forEachConcurrent(entries.values(), jobs, async (entry) => {
    try {
      await installBaseFile(entry, game, partials, previous?.findFile(entry.path));
    } catch (cause) {
      throw new Error(`Base file ${entry.path}: ${errorMessage(cause)}`, { cause });
    }
    completed++;
    if (Date.now() - lastProgress >= 15_000) {
      console.log(`基础包已校验 ${completed}/${entries.size} 个文件`);
      lastProgress = Date.now();
    }
  });
  const launcherFiles = {
    [clientLayout.clientIni]: `[General]\ngame_version=${gameVersion}\nsophon_install_mode=CATEGORY_SCENARIO_FULL\n`,
    [`${clientLayout.gameRoot}/Persistent/audio_lang`]: "Chinese\n",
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
}

const configAsset = `${clientLayout.gameRoot}/sharedassets0.assets`;
