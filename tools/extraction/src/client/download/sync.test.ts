import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test, vi } from "vite-plus/test";
import { validateResourceManifests } from "../../environment/resource-audit.ts";
import * as processRunner from "../../workflow/process.ts";
import { removeSnapshot } from "../snapshot.ts";
import { manifestEntry, readManifestMaps } from "../versions.ts";
import * as dispatch from "./dispatch.ts";
import * as sophon from "./sophon.ts";
import type { BaseFile } from "./sophon-transfer.ts";
import { syncClient } from "./sync.ts";

const checksum = (text: string | Buffer) => createHash("md5").update(text).digest("hex");

function varint(number: number): Buffer {
  const bytes: number[] = [];
  while (number >= 128) {
    bytes.push((number % 128) + 128);
    number = Math.floor(number / 128);
  }
  return Buffer.from([...bytes, number]);
}

function field(number: number, value: number | Buffer | string): Buffer {
  if (typeof value === "number") return Buffer.concat([varint(number * 8), varint(value)]);
  const bytes = Buffer.from(value);
  return Buffer.concat([varint(number * 8 + 2), varint(bytes.length), bytes]);
}

function cachePack(work: string, files: BaseFile[]) {
  const bytes = Buffer.concat(
    files.map((file) =>
      field(
        1,
        Buffer.concat([
          field(1, file.path),
          field(4, file.bytes),
          field(5, file.md5),
          ...file.chunks.map((chunk) =>
            field(
              2,
              Buffer.concat([
                field(1, chunk.id),
                field(2, chunk.md5),
                field(3, chunk.offset),
                field(4, chunk.compressedBytes),
                field(5, chunk.bytes),
              ]),
            ),
          ),
        ]),
      ),
    ),
  );
  const manifest_md5 = checksum(bytes);
  fs.mkdirSync(path.join(work, "manifests"), { recursive: true });
  fs.writeFileSync(path.join(work, "manifests", manifest_md5), bytes);
  return {
    manifest_md5,
    files: files.length,
    bytes: files.reduce((sum, file) => sum + file.bytes, 0),
  };
}

function baseFile(name: string, pieces: string[]): BaseFile {
  let offset = 0;
  const chunks = pieces.map((text) => {
    const bytes = Buffer.byteLength(text);
    const chunk = { id: text, md5: checksum(text), bytes, compressedBytes: bytes, offset };
    offset += bytes;
    return chunk;
  });
  return {
    path: name,
    bytes: offset,
    md5: checksum(pieces.join("")),
    chunks,
    source: { url_prefix: "https://cdn.test/base", url_suffix: "", compression: false },
  };
}

test("同步封存首次下载，静默更新和基础构建换版只补差异，失败后可重跑", async (context) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "loomix-sync-"));
  vi.stubEnv("LOOMIX_DATA_ROOT", root);
  context.onTestFinished(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    removeSnapshot(root);
  });
  let build = 1;
  let silence = 1;
  let offline = false;
  const header = "FilePath,md5,FileSize\n";
  const baseRequests: string[] = [];
  const hotRequests: string[] = [];
  vi.spyOn(sophon, "prepareBase").mockImplementation(async (work) => {
    const manifest = baseFile("PetitPlanet_Data/StreamingAssets/res_versions.json", [header]);
    manifest.chunks[0]!.id = "baseManifest";
    const files = [
      manifest,
      baseFile(sophon.configAsset, ["config"]),
      baseFile("game.bin", build === 1 ? ["keep", "block1"] : ["block2", "keep", "block1", "keep"]),
      build === 1 ? baseFile("tree", ["old"]) : baseFile("tree/new.bin", ["removed"]),
    ];
    if (build === 1) files.push(baseFile("removed.bin", ["removed"]));
    return {
      entries: new Map(files.map((file) => [file.path.toLowerCase(), file])),
      info: { tag: "1.0", build: String(build), packs: { game: cachePack(work, files) } },
    };
  });
  vi.spyOn(dispatch, "discover").mockImplementation(async (asset) => {
    assert.equal(fs.readFileSync(asset, "utf8"), "config");
    return {
      version: "CNRELWin1.0",
      manifestId: "10",
      channels: (["res", "data", "silence_data"] as const).map((name) => ({
        name,
        revision: name === "silence_data" ? silence : 1,
        branch: "main",
        suffix: "",
        directory: `https://cdn.test/${name}/`,
      })),
    };
  });
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const [, channel, name] = new URL(input instanceof Request ? input.url : input).pathname.split(
      "/",
    );
    if (channel === "base") {
      baseRequests.push(name!);
      return new Response(name === "baseManifest" ? header : name);
    }
    const revision = channel === "silence_data" ? silence : 1;
    const text = `${channel}${revision}`;
    const shared =
      channel === "silence_data" ? "" : `SILENCE_DATA.bin,${checksum(text)},${text.length}\n`;
    const manifest = `${header}${channel}.bin,${checksum(text)},${text.length}\n${shared}`;
    if (name === `${channel}_versions.json`) return new Response(manifest);
    if (name === "res_package_catalog.json") return new Response("{}");
    assert.equal(name, `${channel}_revision.json`);
    return Response.json({
      revision,
      branch: "main",
      platform: dispatch.platform,
      version_file_md5: checksum(manifest),
      version_file_size: manifest.length,
      catalog_file_md5: checksum("{}"),
      catalog_file_size: 2,
    });
  });
  const run = processRunner.runProcess;
  vi.spyOn(processRunner, "runProcess").mockImplementation(async (command, args, options) => {
    if (command !== "curl") return run(command, args, options);
    const name = new URL(args.at(-1)!).pathname.split("/")[1]!;
    hotRequests.push(name);
    if (offline) throw new Error("Interrupted transfer");
    fs.writeFileSync(
      args[args.indexOf("--output") + 1]!,
      `${name}${name === "silence_data" ? silence : 1}`,
    );
  });
  const first = await syncClient(2);
  assert.deepEqual(baseRequests.sort(), [
    "baseManifest",
    "block1",
    "config",
    "keep",
    "old",
    "removed",
  ]);
  assert.deepEqual(hotRequests.sort(), ["data", "res", "silence_data"]);
  assert.equal(fs.statSync(first.resolvePath("game.bin")).mode & 0o222, 0);
  const gameRoot = first.resolvePath("PetitPlanet_Data");
  const audit = await validateResourceManifests(gameRoot, "10");
  assert.deepEqual(
    audit.map(({ checked }) => checked),
    [0, 1, 1, 1],
  );
  assert.equal(
    manifestEntry(readManifestMaps(gameRoot, "10"), "Persistent", "SILENCE_DATA.bin")?.md5,
    checksum("silence_data1"),
  );
  baseRequests.length = hotRequests.length = 0;
  assert.equal((await syncClient(2)).id, first.id);
  assert.deepEqual(baseRequests, []);
  assert.deepEqual(hotRequests, []);

  silence++;
  offline = true;
  await assert.rejects(syncClient(2), /Interrupted transfer/);
  await first.verify();
  assert.deepEqual(
    fs.readdirSync(path.join(root, "clients")).filter((name) => !name.startsWith(".")),
    [path.basename(first.directory)],
  );
  offline = false;
  hotRequests.length = 0;
  const second = await syncClient(2);
  assert.notEqual(second.id, first.id);
  assert.deepEqual(baseRequests, []);
  assert.deepEqual(hotRequests, ["silence_data"]);

  silence++;
  offline = true;
  await assert.rejects(syncClient(2), /Interrupted transfer/);
  offline = false;
  silence = 2;
  build++;
  hotRequests.length = 0;
  const third = await syncClient(2);
  assert.deepEqual(baseRequests, ["block2"]);
  assert.deepEqual(hotRequests, []);
  assert.equal(fs.existsSync(third.resolvePath("removed.bin")), false);
  assert.equal(fs.readFileSync(third.resolvePath("tree/new.bin"), "utf8"), "removed");
  assert.equal(fs.readFileSync(third.resolvePath("game.bin"), "utf8"), "block2keepblock1keep");
  await Promise.all([first.verify(), second.verify(), third.verify()]);
});
