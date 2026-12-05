import fs from "node:fs";
import path from "node:path";
import { runProcess } from "./process.ts";

export async function cloneFile(source: string, target: string): Promise<void> {
  if (process.platform === "darwin") await runProcess("/bin/cp", ["-c", source, target]);
  else await fs.promises.copyFile(source, target, fs.constants.COPYFILE_FICLONE);
}

export function copyTree(source: string, destination: string): void {
  const info = fs.lstatSync(source);
  if (info.isSymbolicLink()) throw new Error(`Refusing symbolic link: ${source}`);
  if (!info.isDirectory()) throw new Error(`Copy source is not a directory: ${source}`);
  fs.mkdirSync(destination, { recursive: true, mode: (info.mode & 0o777) | 0o200 });
  for (const name of fs.readdirSync(source)) {
    const input = path.join(source, name);
    const output = path.join(destination, name);
    const child = fs.lstatSync(input);
    if (child.isSymbolicLink()) throw new Error(`Refusing symbolic link: ${input}`);
    if (child.isDirectory()) copyTree(input, output);
    else if (child.isFile()) {
      fs.copyFileSync(input, output, fs.constants.COPYFILE_FICLONE);
      fs.chmodSync(output, child.mode & 0o777);
    } else throw new Error(`Not a regular file: ${input}`);
  }
  fs.chmodSync(destination, info.mode & 0o777);
}
