import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readEnvironment } from "@loomix/resources/environment";

export const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));

export const websiteDirectory = path.join(repoRoot, "resources/website");

const sharedDirectory =
  process.env.NODE_ENV === "test" ? undefined : readEnvironment().LOOMIX_DATA_ROOT;

export function dataRoot(): string {
  const configured =
    process.env.NODE_ENV === "test"
      ? (process.env.LOOMIX_DATA_ROOT ?? path.join(os.tmpdir(), `loomix-test-data-${process.pid}`))
      : sharedDirectory;
  if (!configured) throw new Error("请在仓库根目录 .env 中填写 LOOMIX_DATA_ROOT 绝对路径");
  if (!path.isAbsolute(configured)) throw new Error("LOOMIX_DATA_ROOT must be an absolute path");
  return path.resolve(configured);
}

export function artifactsRoot(): string {
  return path.join(dataRoot(), "artifacts");
}

export function cacheRoot(): string {
  return path.join(dataRoot(), "cache");
}

export function clientsRoot(): string {
  return path.join(dataRoot(), "clients");
}

export function within(root: string, relative: string): string {
  if (path.isAbsolute(relative) || relative.includes("\\"))
    throw new Error(`Unsafe relative path: ${relative}`);
  const file = path.resolve(root, relative);
  const rel = path.relative(root, file);
  if (!rel || rel === ".." || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel))
    throw new Error(`Unsafe relative path: ${relative}`);
  for (let current = file; ; current = path.dirname(current)) {
    try {
      if (fs.lstatSync(current).isSymbolicLink())
        throw new Error(`Refusing symbolic link: ${current}`);
    } catch (error) {
      if (!(error instanceof Error && "code" in error && error.code === "ENOENT")) throw error;
    }
    if (current === path.resolve(root)) break;
  }
  return file;
}

export function assertIdentity(id: string, name: string): void {
  if (!/^[a-f0-9]{64}$/.test(id)) throw new Error(`Invalid ${name} identity: ${id}`);
}
