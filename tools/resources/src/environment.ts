import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";

export function readEnvironment(
  file: string | URL = new URL("../../../.env", import.meta.url),
): Readonly<Record<string, string | undefined>> {
  try {
    return parseEnv(readFileSync(file, "utf8"));
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") return {};
    throw error;
  }
}

export function developmentResources(file?: string | URL) {
  const value = readEnvironment(file).LOOMIX_DEV_RESOURCES;
  if (value === "local" || value === "published") return value;
  throw new Error("请在仓库根目录 .env 中设置 LOOMIX_DEV_RESOURCES=local 或 published");
}
