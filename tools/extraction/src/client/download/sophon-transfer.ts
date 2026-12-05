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

const decompress = promisify(zstdDecompress);

export interface DownloadSource {
  url_prefix: string;
  url_suffix: string;
  compression: boolean;
}

export interface Payload {
  id: string;
  bytes: number;
  md5: string;
  compressedBytes: number;
  compressedMd5?: string;
}

export interface BaseFile extends VersionEntry {
  chunks: (Payload & { offset: number })[];
  source: DownloadSource;
}

export function readChunk(handle: number, offset: number, chunk: Payload): Buffer | undefined {
  const bytes = Buffer.allocUnsafe(chunk.bytes);
  if (
    fs.readSync(handle, bytes, 0, bytes.length, offset) === bytes.length &&
    createHash("md5").update(bytes).digest("hex") === chunk.md5
  )
    return bytes;
}

export type ReadPreviousChunk = (chunk: Payload) => Buffer | undefined;

export async function fetchPayload(source: DownloadSource, payload: Payload): Promise<Buffer> {
  if (!/^[\w-]+$/.test(payload.id)) throw new Error(`Invalid Sophon payload ID: ${payload.id}`);
  const url = new URL(source.url_prefix);
  url.pathname = `${url.pathname.replace(/\/$/, "")}/${encodeURIComponent(payload.id + source.url_suffix)}`;
  for (let attempt = 0; ; attempt++) {
    try {
      const raw = await fetchBytes(url);
      const expected = source.compression ? payload.compressedBytes : payload.bytes;
      if (raw.length !== expected) throw new Error(`Download size mismatch: ${payload.id}`);
      if (payload.compressedMd5 && source.compression)
        checkBytes(raw, { bytes: expected, md5: payload.compressedMd5 }, payload.id);
      const data = source.compression
        ? await decompress(raw, { maxOutputLength: Math.max(1, payload.bytes) })
        : raw;
      checkBytes(data, payload, payload.id);
      return data;
    } catch (error) {
      if (attempt === 3) throw error;
      await setTimeout(250 * 2 ** attempt);
    }
  }
}

export async function installBaseFile(
  entry: BaseFile,
  game: string,
  partials: string,
  previous?: string,
  readPrevious?: ReadPreviousChunk,
) {
  const target = within(game, entry.path);
  if (await matches(entry, target)) return 0;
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
  let downloaded = 0;
  try {
    for (const chunk of entry.chunks) {
      if (
        existingSize !== undefined &&
        chunk.offset + chunk.bytes <= existingSize &&
        readChunk(handle, chunk.offset, chunk)
      )
        continue;
      let data = readPrevious?.(chunk);
      if (!data) {
        data = await fetchPayload(entry.source, chunk);
        downloaded += entry.source.compression ? chunk.compressedBytes : chunk.bytes;
      }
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
  return downloaded;
}
