import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { marketIndex } from "@loomix/resources/market-index";
import { resolveResourceConfig } from "@loomix/resources/resource-config";

export async function buildMarketCatalog(mode: string) {
  const index = await marketIndex(resolveResourceConfig(mode));
  const dir = new URL("../generated/", import.meta.url);
  await mkdir(dir, { recursive: true });
  const file = new URL("catalog.market.json", dir);
  const json = JSON.stringify(index);
  // 避免重复启动开发服务时触发其他实例重载，也避免读到未写完的 JSON。
  if ((await readFile(file, "utf8").catch(() => null)) !== json) {
    const temporary = new URL("catalog-" + process.pid + ".tmp", dir);
    await writeFile(temporary, json);
    await rename(temporary, file);
  }
}

if (import.meta.main) await buildMarketCatalog(process.argv[2] ?? "production");
