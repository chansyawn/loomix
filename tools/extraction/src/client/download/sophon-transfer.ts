import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { setTimeout } from "node:timers/promises";
import { promisify } from "node:util";
import { zstdDecompress } from "node:zlib";
import { within } from "../../paths.ts";
import { cloneFile } from "../../workflow/copy.ts";
import type { VersionEntry } from "../versions.ts";
import { fetchBytes } from "./dispatch.ts";
import { checkBytes, matches, verifyFile } from "./files.ts";
import type { BasePack } from "./release.ts";

const decompress = promisify(zstdDecompress);

export interface Payload {
  id: string;
  bytes: number;
  md5: string;
  compressedBytes: number;
  compressedMd5?: string;
}

export interface BaseFile extends VersionEntry {
  chunks: (Payload & { offset: number })[];
  source: BasePack["chunks"];
}

function matchesChunk(handle: number, chunk: Payload & { offset: number }): boolean {
  const bytes = Buffer.allocUnsafe(chunk.bytes);
  return (
    fs.readSync(handle, bytes, 0, bytes.length, chunk.offset) === bytes.length &&
    createHash("md5").update(bytes).digest("hex") === chunk.md5
  );
}

export function sophonUrl(prefix: string, id: string, suffix = ""): URL {
  if (!/^[\w-]+$/.test(id)) throw new Error(`Invalid Sophon payload ID: ${id}`);
  const url = new URL(prefix);
  url.pathname = `${url.pathname.replace(/\/$/, "")}/${encodeURIComponent(id + suffix)}`;
  return url;
}

export async function fetchSophonBytes(
  url: URL,
  {
    compression,
    bytes,
    compressedBytes,
    compressedMd5,
  }: {
    compression: boolean;
    bytes: number;
    compressedBytes: number;
    compressedMd5?: string;
  },
  verify: (data: Buffer) => void,
): Promise<Buffer> {
  const label = url.pathname;
  const expected = compression ? compressedBytes : bytes;
  for (let attempt = 0; ; attempt++) {
    try {
      const raw = await fetchBytes(url);
      if (raw.length !== expected) throw new Error(`Download size mismatch: ${label}`);
      if (compression && compressedMd5)
        checkBytes(raw, { bytes: expected, md5: compressedMd5 }, label);
      const data = compression
        ? await decompress(raw, { maxOutputLength: Math.max(1, bytes) })
        : raw;
      if (data.length !== bytes) throw new Error(`Payload size mismatch: ${label}`);
      verify(data);
      return data;
    } catch (error) {
      if (attempt === 3) throw error;
      await setTimeout(250 * 2 ** attempt);
    }
  }
}

function fetchChunk(source: BaseFile["source"], chunk: Payload): Promise<Buffer> {
  const { urlPrefix, urlSuffix, compression } = source;
  return fetchSophonBytes(
    sophonUrl(urlPrefix, chunk.id, urlSuffix),
    { ...chunk, compression },
    (data) => checkBytes(data, chunk, chunk.id),
  );
}

export async function installBaseFile(
  entry: BaseFile,
  game: string,
  partials: string,
  previous?: string,
): Promise<void> {
  const target = within(game, entry.path);
  if (await matches(entry, target)) return;
  const partial = within(partials, entry.path);
  fs.mkdirSync(path.dirname(partial), { recursive: true });
  if (!fs.existsSync(partial) && fs.existsSync(target)) fs.renameSync(target, partial);
  if (
    !fs.existsSync(partial) &&
    previous &&
    fs.lstatSync(previous, { throwIfNoEntry: false })?.isFile()
  ) {
    await cloneFile(previous, partial);
  }
  const existingSize = fs.statSync(partial, { throwIfNoEntry: false })?.size;
  if (existingSize !== undefined) fs.chmodSync(partial, 0o600);
  const handle = fs.openSync(partial, existingSize === undefined ? "wx+" : "r+");
  try {
    for (const chunk of entry.chunks) {
      if (
        existingSize !== undefined &&
        chunk.offset + chunk.bytes <= existingSize &&
        matchesChunk(handle, chunk)
      )
        continue;
      const data = await fetchChunk(entry.source, chunk);
      let written = 0;
      while (written < data.length) {
        const count = fs.writeSync(
          handle,
          data,
          written,
          data.length - written,
          chunk.offset + written,
        );
        if (!count) throw new Error(`Could not write chunk: ${entry.path}`);
        written += count;
      }
    }
    fs.ftruncateSync(handle, entry.bytes);
  } finally {
    fs.closeSync(handle);
  }
  await verifyFile(entry, partial);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.renameSync(partial, target);
}
