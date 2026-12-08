import { z } from "zod";
import { validateEntry } from "./files.ts";
import { Message } from "./protobuf.ts";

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
