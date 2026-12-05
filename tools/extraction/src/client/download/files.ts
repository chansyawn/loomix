import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import { readJson, writeJson } from "../../workflow/json.ts";
import type { VersionEntry } from "../versions.ts";

export function validateEntry(entry: VersionEntry): void {
  if (
    !/^[a-f0-9]{32}$/.test(entry.md5) ||
    !Number.isSafeInteger(entry.bytes) ||
    entry.bytes < 0 ||
    /[:\\\0]/.test(entry.path) ||
    entry.path.split("/").some((part) => !part || part === "." || part === "..")
  )
    throw new Error(`Invalid download manifest entry: ${entry.path}`);
}

export async function matches(entry: VersionEntry, file: string): Promise<boolean> {
  const stat = fs.lstatSync(file, { throwIfNoEntry: false });
  if (!stat?.isFile() || stat.size !== entry.bytes) return false;
  const hash = createHash("md5");
  for await (const chunk of fs.createReadStream(file)) hash.update(chunk);
  return hash.digest("hex") === entry.md5;
}

export async function verifyFile(entry: VersionEntry, file: string): Promise<void> {
  if (!(await matches(entry, file))) throw new Error(`File size or MD5 mismatch: ${file}`);
}

export function checkBytes(
  raw: Buffer,
  expected: { bytes: number; md5: string },
  name: string,
): void {
  if (raw.length !== expected.bytes || createHash("md5").update(raw).digest("hex") !== expected.md5)
    throw new Error(`Manifest size or MD5 mismatch: ${name}`);
}

export function atomicJson(file: string, value: unknown): void {
  const temp = `${file}.${randomUUID()}.tmp`;
  try {
    writeJson(temp, value);
    fs.renameSync(temp, file);
  } finally {
    fs.rmSync(temp, { force: true });
  }
}

export function pin(file: string, value: unknown): void {
  if (!fs.existsSync(file)) atomicJson(file, value);
  else if (!isDeepStrictEqual(readJson(file), value))
    throw new Error("Download version changed; start in a new directory");
}

export async function forEachFile<T>(
  items: Iterable<T>,
  jobs: number,
  visit: (item: T) => Promise<void>,
): Promise<void> {
  const iterator = items[Symbol.iterator]();
  let failed = false;
  async function worker() {
    try {
      while (!failed) {
        const next = iterator.next();
        if (next.done) return;
        await visit(next.value);
      }
    } catch (error) {
      failed = true;
      throw error;
    }
  }
  const results = await Promise.allSettled(Array.from({ length: jobs }, worker));
  for (const result of results) if (result.status === "rejected") throw result.reason;
}

export async function stageFile(
  entry: VersionEntry,
  target: string,
  write: (temporary: string) => Promise<void>,
): Promise<void> {
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const temp = `${target}.${randomUUID()}.tmp`;
  try {
    await write(temp);
    await verifyFile(entry, temp);
    fs.renameSync(temp, target);
  } finally {
    fs.rmSync(temp, { force: true });
  }
}
