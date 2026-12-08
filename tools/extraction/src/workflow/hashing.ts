import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export interface FileHash {
  path: string;
  sha256: string;
  bytes: number;
}

export function digest(value: object | string): string {
  return crypto
    .createHash("sha256")
    .update(
      value instanceof Uint8Array
        ? value
        : typeof value === "string"
          ? value
          : JSON.stringify(value),
    )
    .digest("hex");
}

export async function hashFile(
  file: string,
  includeMd5 = false,
): Promise<Omit<FileHash, "path"> & { md5?: string }> {
  const hash = crypto.createHash("sha256");
  const md5 = includeMd5 ? crypto.createHash("md5") : undefined;
  let bytes = 0;
  for await (const chunk of fs.createReadStream(file, { highWaterMark: 1024 * 1024 })) {
    hash.update(chunk);
    md5?.update(chunk);
    bytes += chunk.length;
  }
  return { sha256: hash.digest("hex"), bytes, ...(md5 && { md5: md5.digest("hex") }) };
}

export function filesWithin(root: string): string[] {
  if (fs.lstatSync(root).isSymbolicLink()) throw new Error(`Refusing symbolic link: ${root}`);
  const result: string[] = [];
  function visit(directory: string) {
    for (const name of fs.readdirSync(directory).sort()) {
      const file = path.join(directory, name);
      const stat = fs.lstatSync(file);
      if (stat.isSymbolicLink()) throw new Error(`Refusing symbolic link: ${file}`);
      if (stat.isDirectory()) visit(file);
      else if (stat.isFile()) result.push(path.relative(root, file).split(path.sep).join("/"));
      else throw new Error(`Not a regular file: ${file}`);
    }
  }
  visit(root);
  return result;
}

export interface ResourceChecksum {
  md5: string;
  bytes: number;
  sha256: string;
}

export async function inventory(
  root: string,
  files = filesWithin(root),
  checksums?: { files: ReadonlySet<string>; results: Map<string, ResourceChecksum> },
): Promise<FileHash[]> {
  const result: FileHash[] = [];
  for (const file of [...files].sort()) {
    const absolute = path.join(root, file);
    const { sha256, bytes, md5 } = await hashFile(absolute, checksums?.files.has(absolute));
    result.push({ path: file, sha256, bytes });
    if (md5 !== undefined) checksums?.results.set(absolute, { md5, bytes, sha256 });
  }
  return result;
}
