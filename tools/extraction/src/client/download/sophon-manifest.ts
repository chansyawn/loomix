import { createHash } from "node:crypto";
import fs from "node:fs";
import { z } from "zod";
import { within } from "../../paths.ts";
import type { ClientSnapshot } from "../snapshot.ts";
import { validateEntry } from "./files.ts";
import { Message } from "./protobuf.ts";
import { readChunk, type ReadPreviousChunk } from "./sophon-transfer.ts";

const md5 = z.hash("md5");

export function readSophonManifest(raw: Buffer) {
  return new Message(raw).messages(1).map((record) => {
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
    return { ...file, chunks };
  });
}

function indexChunks(work: string, checksums: string[]) {
  const index = new Map<string, { path: string; offset: number }[]>();
  for (const checksum of checksums) {
    const file = within(work, `manifests/${checksum}`);
    if (!fs.existsSync(file)) continue;
    const raw = fs.readFileSync(file);
    if (createHash("md5").update(raw).digest("hex") !== checksum) continue;
    for (const entry of readSophonManifest(raw)) {
      for (const chunk of entry.chunks) {
        const location = { path: entry.path, offset: chunk.offset };
        const sources = index.get(chunk.md5);
        if (sources) sources.push(location);
        else index.set(chunk.md5, [location]);
      }
    }
  }
  return index;
}

export function previousChunkReader(
  work: string,
  checksums: string[],
  snapshot: ClientSnapshot,
): ReadPreviousChunk {
  let index: ReturnType<typeof indexChunks> | undefined;
  return (chunk) => {
    index ??= indexChunks(work, checksums);
    for (const source of index.get(chunk.md5) ?? []) {
      const file = snapshot.findFile(source.path);
      if (!file || !fs.lstatSync(file, { throwIfNoEntry: false })?.isFile()) continue;
      const handle = fs.openSync(file, "r");
      try {
        const bytes = readChunk(handle, source.offset, chunk);
        if (bytes) return bytes;
      } finally {
        fs.closeSync(handle);
      }
    }
  };
}
