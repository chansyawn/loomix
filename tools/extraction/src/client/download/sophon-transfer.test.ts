import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { zstdCompressSync } from "node:zlib";
import { test, vi } from "vite-plus/test";
import { installBaseFile, type BaseFile } from "./sophon-transfer.ts";

const digest = (data: Buffer) => createHash("md5").update(data).digest("hex");

test("resumes a partial base file and only fetches missing or damaged chunks", async (context) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "loomix-base-"));
  context.onTestFinished(() => fs.rmSync(root, { recursive: true, force: true }));
  const game = path.join(root, "game");
  const partials = path.join(root, "partials");
  const data = ["keep", "mend", "last", "tail"].map((text) => Buffer.from(text));
  const compressed = data.map((chunk) => zstdCompressSync(chunk));
  const complete = Buffer.concat(data);
  const entry: BaseFile = {
    path: "game.bin",
    bytes: complete.length,
    md5: digest(complete),
    source: { url_prefix: "https://cdn.test/chunks", url_suffix: ".zst", compression: true },
    chunks: data.map((chunk, index) => ({
      id: `part${index}`,
      bytes: chunk.length,
      md5: digest(chunk),
      offset: index * 4,
      compressedBytes: compressed[index]!.length,
      compressedMd5: digest(compressed[index]!),
    })),
  };
  const target = path.join(game, entry.path);
  const partial = path.join(partials, entry.path);
  fs.mkdirSync(partials);
  fs.writeFileSync(partial, "keepBAD!lastta");
  let interrupted = true;
  const requests: string[] = [];
  const fetch = vi.spyOn(globalThis, "fetch").mockImplementation(async (url) => {
    const pathname = new URL(url instanceof Request ? url.url : url).pathname;
    requests.push(pathname);
    if (pathname === "/chunks/part1.zst") return new Response(Uint8Array.from(compressed[1]!));
    assert.equal(pathname, "/chunks/part3.zst");
    return new Response(Uint8Array.from(compressed[interrupted ? 0 : 3]!));
  });
  context.onTestFinished(() => fetch.mockRestore());
  await assert.rejects(installBaseFile(entry, game, partials), /MD5 mismatch/);
  assert.equal(fs.existsSync(target), false);
  assert.equal(fs.readFileSync(partial, "utf8"), "keepmendlastta");
  interrupted = false;
  requests.length = 0;
  await installBaseFile(entry, game, partials);
  assert.deepEqual(requests, ["/chunks/part3.zst"]);
  assert.deepEqual(fs.readFileSync(target), complete);
  assert.equal(fs.existsSync(partial), false);
  requests.length = 0;
  await installBaseFile(entry, game, partials);
  assert.deepEqual(requests, []);
});
