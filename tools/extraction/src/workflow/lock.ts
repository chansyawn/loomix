import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { setTimeout } from "node:timers/promises";
import { errorCode } from "./errors.ts";

async function removeEmptyDirectory(directory: string) {
  try {
    await fs.rmdir(directory);
  } catch (error) {
    if (!["ENOENT", "ENOTEMPTY", "EEXIST"].includes(errorCode(error) ?? "")) throw error;
  }
}

async function canAcquire(directory: string): Promise<boolean> {
  try {
    const names = await fs.readdir(directory);
    if (names.length === 0) {
      const stat = await fs.stat(directory);
      if (Date.now() - stat.mtimeMs <= 30_000) return false;
    } else {
      if (names.length !== 1) return false;
      const name = names[0]!;
      const owner = path.join(directory, name);
      let pid: unknown = Number(/^(\d+)-[\da-f-]{36}$/.exec(name)?.[1]);
      if (name === "owner.json") {
        const legacy: unknown = JSON.parse(await fs.readFile(owner, "utf8"));
        pid = legacy && typeof legacy === "object" && "pid" in legacy && legacy.pid;
      }
      if (typeof pid !== "number" || !Number.isSafeInteger(pid) || pid <= 0) return false;
      try {
        process.kill(pid, 0);
        return false;
      } catch (error) {
        if (errorCode(error) !== "ESRCH") return false;
      }
      await fs.unlink(owner);
    }
    await removeEmptyDirectory(directory);
    return true;
  } catch (error) {
    if (error instanceof SyntaxError) return false;
    if (errorCode(error) !== "ENOENT") throw error;
    return true;
  }
}

async function acquire(directory: string, owner: string) {
  if (!(await canAcquire(directory))) return false;
  const prepared = await fs.mkdtemp(`${directory}.pending-`);
  try {
    await fs.writeFile(path.join(prepared, owner), "");
    await fs.rename(prepared, directory);
    return true;
  } catch (error) {
    await fs.rm(prepared, { recursive: true, force: true });
    const code = errorCode(error);
    const windowsConflict = process.platform === "win32" && code === "EPERM";
    if (code === "EEXIST" || code === "ENOTEMPTY" || windowsConflict) return false;
    throw error;
  }
}

export async function withLock<T>(
  directory: string,
  action: () => T | Promise<T>,
  { timeout = 20 * 60_000, interval = 250 } = {},
): Promise<T> {
  await fs.mkdir(path.dirname(directory), { recursive: true });
  const owner = `${process.pid}-${randomUUID()}`;
  const started = Date.now();
  while (!(await acquire(directory, owner))) {
    if (Date.now() - started >= timeout)
      throw new Error(`Timed out waiting for lock; check ${directory}`);
    await setTimeout(interval);
  }
  try {
    return await action();
  } finally {
    await fs.unlink(path.join(directory, owner));
    await removeEmptyDirectory(directory);
  }
}
