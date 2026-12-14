import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { zstdCompressSync, zstdDecompressSync } from "node:zlib";
import { test, vi } from "vite-plus/test";
import { validateResourceManifests } from "../../environment/resource-audit.ts";
import { digest } from "../../workflow/hashing.ts";
import * as processRunner from "../../workflow/process.ts";
import { removeSnapshot } from "../snapshot.ts";
import { manifestEntry, readManifestMaps } from "../versions.ts";
import * as dispatch from "./dispatch.ts";
import { compareReleases } from "./check.ts";
import { downloadClient } from "./download.ts";
import { clientReleaseSchema } from "./release.ts";
import { resolveClientRelease } from "./resolve.ts";

const md5 = (data: string | Buffer) => createHash("md5").update(data).digest("hex");
const header = "FilePath,md5,FileSize\n";
const cdn = "https://cdn.test";
const gameRoot = "PetitPlanet_Data";
const channelNames = ["data", "res", "silence_data"] as const;

function varint(number: number): Buffer {
  const bytes: number[] = [];
  while (number >= 128) {
    bytes.push((number % 128) | 128);
    number = Math.floor(number / 128);
  }
  return Buffer.from([...bytes, number]);
}

function field(number: number, value: number | Buffer | string): Buffer {
  if (typeof value === "number") return Buffer.concat([varint(number * 8), varint(value)]);
  const bytes = Buffer.from(value);
  return Buffer.concat([varint(number * 8 + 2), varint(bytes.length), bytes]);
}

function setup(context: { onTestFinished: (cleanup: () => void) => void }) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "loomix-download-"));
  vi.stubEnv("LOOMIX_DATA_ROOT", root);
  context.onTestFinished(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    removeSnapshot(root);
  });
  const payloads = new Map<string, string | Buffer>();
  const requests: string[] = [];
  let activeBuild = 1;
  let offline = false;

  function pack(build: number, category: string, files: Record<string, string[]>) {
    let totalBytes = 0;
    let chunkCount = 0;
    const manifest = Buffer.concat(
      Object.entries(files).map(([name, pieces]) => {
        const text = pieces.join("");
        totalBytes += text.length;
        let offset = 0;
        const chunks = pieces.map((piece) => {
          const id = md5(piece);
          const chunk = field(
            2,
            Buffer.concat([
              field(1, id),
              field(2, id),
              field(3, offset),
              field(4, piece.length),
              field(5, piece.length),
            ]),
          );
          offset += piece.length;
          chunkCount++;
          payloads.set(`/base/${build}/${category}/${id}`, piece);
          return chunk;
        });
        return field(
          1,
          Buffer.concat([field(1, name), field(4, text.length), field(5, md5(text)), ...chunks]),
        );
      }),
    );
    const compressedManifest = zstdCompressSync(manifest);
    payloads.set(`/base/${build}/${category}/manifest`, compressedManifest);
    const source = {
      url_prefix: `${cdn}/base/${build}/${category}`,
      url_suffix: "",
      compression: false,
      encryption: false,
      password: "",
    };
    return {
      matching_field: category,
      manifest: {
        id: "manifest",
        checksum: md5(manifest),
        compressed_size: compressedManifest.length,
        uncompressed_size: manifest.length,
      },
      manifest_download: { ...source, compression: true },
      chunk_download: source,
      stats: {
        file_count: Object.keys(files).length,
        uncompressed_size: totalBytes,
        chunk_count: chunkCount,
      },
    };
  }

  function buildFixture(build: number) {
    const channels = channelNames.map((name, index) => {
      const revision = build * 10 + index;
      const suffix = `suffix${revision}`;
      const directory = `/hot/${revision}_${suffix}/`;
      const contents = name === "res" ? "same-resource" : `${name}${revision}`;
      const shared =
        name === "data" ? `silence_data.bin,${md5(contents)},${contents.length}\n` : "";
      const versions = `${header}${name}.bin,${md5(contents)},${contents.length}\n${shared}`;
      payloads.set(`${directory}${name}.bin`, contents);
      payloads.set(`${directory}${name}_versions.json`, versions);
      payloads.set(
        `${directory}${name}_revision.json`,
        JSON.stringify({
          revision,
          branch: "main",
          platform: dispatch.platform,
          suffix,
          version_file_md5: md5(versions),
          version_file_size: versions.length,
          catalog_file_md5: md5("{}"),
          catalog_file_size: 2,
        }),
      );
      if (name === "res") payloads.set(`${directory}res_package_catalog.json`, "{}");
      return { name, revision, branch: "main", suffix, directory: cdn + directory };
    });
    const game = pack(build, "game", {
      [`${gameRoot}/sharedassets0.assets`]: ["config"],
      [`${gameRoot}/StreamingAssets/res_versions.json`]: [header],
      "game.bin": ["keep", `new${build}`],
    });
    const voice = pack(build, "zh-cn", { "voice.bin": ["voice"] });
    return { tag: "1.0", build_id: String(build), manifests: [game, voice], channels };
  }

  const builds = [buildFixture(1), buildFixture(2)];
  vi.spyOn(dispatch, "discover").mockImplementation(async (asset) => {
    assert.equal(fs.readFileSync(asset, "utf8"), "config");
    return {
      version: "CNRELWin1.0",
      manifestId: "10",
      channels: builds[activeBuild - 1]!.channels,
    };
  });
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = new URL(input instanceof Request ? input.url : input);
    requests.push(url.pathname);
    assert.equal(offline, false, `Unexpected network access to ${url.pathname}`);
    const json = (data: unknown) => Response.json({ retcode: 0, data });
    if (url.pathname.endsWith("/getGameBranches")) {
      return json({
        game_branches: [
          { game: { biz: "hyg_cn" }, main: { package_id: "p", branch: "main", password: "" } },
        ],
      });
    }
    if (url.pathname.endsWith("/getBuild")) return json(builds[activeBuild - 1]);
    const payload = payloads.get(url.pathname);
    return payload === undefined
      ? new Response(null, { status: 404 })
      : new Response(typeof payload === "string" ? payload : Uint8Array.from(payload));
  });
  const run = processRunner.runProcess;
  vi.spyOn(processRunner, "runProcess").mockImplementation(async (command, args, options) => {
    if (command !== "curl") return run(command, args, options);
    const pathname = new URL(args.at(-1)!).pathname;
    requests.push(pathname);
    assert.equal(offline, false, `Unexpected network access to ${pathname}`);
    const content = payloads.get(pathname);
    if (content === undefined) throw new Error(`HTTP 404: ${pathname}`);
    fs.writeFileSync(args[args.indexOf("--output") + 1]!, content);
  });
  return {
    root,
    payloads,
    requests,
    selectBuild: (build: number) => {
      activeBuild = build;
    },
    goOffline: () => {
      offline = true;
    },
  };
}

test("按锁定清单下载，切换版本后能继续原任务，并可离线复用快照", async (context) => {
  const { payloads, requests, selectBuild, goOffline } = setup(context);
  const first = await resolveClientRelease();
  assert.equal(first.schemaVersion, 2);
  const compressed = payloads.get("/base/1/game/manifest");
  assert.ok(Buffer.isBuffer(compressed));
  const gameManifest = zstdDecompressSync(compressed);
  assert.deepEqual(first.base.game, {
    manifest: {
      url: `${cdn}/base/1/game/manifest`,
      compression: true,
      bytes: gameManifest.length,
      compressedBytes: compressed.length,
      sha256: digest(gameManifest),
    },
    chunks: { urlPrefix: `${cdn}/base/1/game`, compression: false },
  });
  assert.equal(first.hotUpdate.data.branch, "main");
  assert.equal("branch" in first.hotUpdate.res, false);
  assert.equal("suffix" in first.hotUpdate.data, false);
  assert.deepEqual(
    Object.values(first.hotUpdate).map(({ revision }) => revision),
    [11, 10, 12],
  );
  selectBuild(2);
  const second = await resolveClientRelease();

  const missing = "/hot/12_suffix12/silence_data.bin";
  const bytes = payloads.get(missing)!;
  payloads.delete(missing);
  requests.length = 0;
  await assert.rejects(downloadClient(first, 1), /404.*silence_data\.bin/);
  assert.ok(requests.includes("/hot/10_suffix10/data.bin"));
  const [newer, duplicate] = await Promise.all([
    downloadClient(second, 2),
    downloadClient(second, 2),
  ]);
  assert.equal(newer.id, duplicate.id);
  assert.equal(requests.filter((url) => url === "/base/2/game/manifest").length, 1);

  payloads.set(missing, bytes);
  requests.length = 0;
  const older = await downloadClient(first, 1);
  assert.deepEqual(
    requests.filter((url) => url.endsWith(".bin")),
    [missing],
  );
  assert.equal(
    requests.some((url) => /getBuild|getGameBranches/.test(url)),
    false,
  );
  assert.equal(fs.readFileSync(older.resolvePath("game.bin"), "utf8"), "keepnew1");
  assert.equal(fs.statSync(older.resolvePath("game.bin")).mode & 0o222, 0);
  const olderGame = older.resolvePath(gameRoot);
  const { reports: audit } = await validateResourceManifests(olderGame, "10");
  assert.deepEqual(
    audit.map(({ checked }) => checked),
    [0, 1, 1, 1],
  );
  assert.equal(
    manifestEntry(readManifestMaps(olderGame, "10"), "Persistent", "silence_data.bin")?.md5,
    md5("silence_data12"),
  );
  assert.notEqual(older.id, newer.id);
  goOffline();
  const { base, ...rest } = first;
  const reordered = { base: { "zh-cn": base["zh-cn"], game: base.game }, ...rest };
  assert.equal((await downloadClient(reordered, 1)).id, older.id);
  await Promise.all([older.verify(), newer.verify()]);
});

test("客户端更新检查忽略键顺序，但识别静默更新和同版本摘要变化", async (context) => {
  setup(context);
  const release = await resolveClientRelease();
  const { base, ...rest } = release;
  const reordered = { ...rest, base: { "zh-cn": base["zh-cn"], game: base.game } };
  assert.equal(compareReleases(release, reordered).changed, false);
  const silent = structuredClone(release);
  delete silent.hotUpdate.silence_data;
  assert.equal(compareReleases(release, silent).changed, true);
  const revised = structuredClone(release);
  revised.hotUpdate.res.catalogSha256 = "0".repeat(64);
  const result = compareReleases(release, revised);
  assert.deepEqual(result.previous, result.current);
  assert.equal(result.changed, true);
  assert.throws(() => compareReleases(release, {}));
});

test("拒绝锁定摘要不匹配的清单", async (context) => {
  const { payloads } = setup(context);
  const release = await resolveClientRelease();
  payloads.set("/hot/10_suffix10/data_revision.json", "{}");
  await assert.rejects(downloadClient(release, 1), /SHA-256 mismatch: data_revision\.json/);
});

test("基础包清单使用解压后内容的锁定摘要", async (context) => {
  setup(context);
  const release = await resolveClientRelease();
  release.base.game.manifest.sha256 = "0".repeat(64);
  await assert.rejects(downloadClient(release, 1), /SHA-256 mismatch: Sophon game manifest/);
});

test("快照目录移动前后中断均可从本地恢复", async (context) => {
  const { root, selectBuild, goOffline } = setup(context);
  const before = await resolveClientRelease();
  selectBuild(2);
  const after = await resolveClientRelease();
  let interrupt: "before" | "after" | undefined = "before";
  const rename = fs.renameSync;
  const mock = vi.spyOn(fs, "renameSync").mockImplementation((source, destination) => {
    if (typeof source === "string" && path.basename(source).startsWith(".staging-")) {
      if (interrupt === "before") throw new Error("Interrupted before sealing");
      if (interrupt === "after") {
        rename(source, destination);
        throw new Error("Interrupted after sealing");
      }
    }
    rename(source, destination);
  });
  await assert.rejects(downloadClient(before, 1), /Interrupted before sealing/);
  interrupt = "after";
  await assert.rejects(downloadClient(after, 1), /Interrupted after sealing/);
  mock.mockRestore();
  goOffline();
  const [first, second] = await Promise.all([downloadClient(before, 1), downloadClient(after, 1)]);
  assert.equal(
    fs.existsSync(
      path.join(root, "clients", `.staging-${digest(clientReleaseSchema.parse(before))}`),
    ),
    false,
  );
  await Promise.all([first.verify(), second.verify()]);
});
