import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test, vi } from "vite-plus/test";
import * as processRunner from "../../workflow/process.ts";
import { removeSnapshot } from "../snapshot.ts";
import * as dispatch from "./dispatch.ts";
import * as sophon from "./sophon.ts";
import type { BaseFile } from "./sophon-transfer.ts";
import { syncClient } from "./sync.ts";

const checksum = (text: string) => createHash("md5").update(text).digest("hex");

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
  const baseRequests: string[] = [];
  const hotRequests: string[] = [];
  vi.spyOn(sophon, "prepareBase").mockImplementation(async () => {
    const files = [
      baseFile(sophon.configAsset, ["config"]),
      baseFile("game.bin", ["keep", `block${build}`]),
    ];
    if (build === 1) files.push(baseFile("removed.bin", ["removed"]));
    return {
      entries: new Map(files.map((file) => [file.path.toLowerCase(), file])),
      info: { tag: "1.0", build: String(build), packs: {} },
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
      return new Response(name);
    }
    const revision = channel === "silence_data" ? silence : 1;
    const text = `${channel}${revision}`;
    const manifest = `FilePath,md5,FileSize\n${channel}.bin,${checksum(text)},${text.length}\n`;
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
  assert.deepEqual(baseRequests.sort(), ["block1", "config", "keep", "removed"]);
  assert.deepEqual(hotRequests.sort(), ["data", "res", "silence_data"]);
  assert.equal(fs.statSync(first.resolvePath("game.bin")).mode & 0o222, 0);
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
  assert.equal(fs.readFileSync(third.resolvePath("game.bin"), "utf8"), "keepblock2");
  await Promise.all([first.verify(), second.verify(), third.verify()]);
});
