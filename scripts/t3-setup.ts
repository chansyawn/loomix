import { lstatSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { developmentMarket } from "../apps/services/scripts/development.ts";
import { developmentResources, readEnvironment } from "../tools/resources/src/environment.ts";

function hasConfig(file: string) {
  const stat = lstatSync(file, { throwIfNoEntry: false });
  if (stat && !stat.isFile()) throw new Error(`配置必须是普通文件：${file}`);
  return !!stat;
}

export async function setupWorktree(root: string, project: string) {
  const file = join(root, ".env");
  const source = join(project, ".env");
  const existing = hasConfig(file);
  const config = existing ? file : hasConfig(source) ? source : join(root, ".env.example");
  const resources = developmentResources(config);
  const { LOOMIX_DEV_MARKET, LOOMIX_DATA_ROOT = "" } = readEnvironment(config);
  const key = join(root, "apps/services/.dev.vars");
  if (LOOMIX_DEV_MARKET === "live") hasConfig(key);
  const { mode } = await developmentMarket(LOOMIX_DEV_MARKET, key);
  if (!existing) {
    // 仅继承开发选项。不能把主工作区的发布、诊断或账号凭据带到新分支。
    const quote = ["'", '"', "`"].find((value) => !LOOMIX_DATA_ROOT.includes(value));
    if (!quote || /[\r\n]/.test(LOOMIX_DATA_ROOT)) throw new Error("请检查 LOOMIX_DATA_ROOT 路径");
    const settings = [
      `LOOMIX_DEV_RESOURCES=${resources}`,
      `LOOMIX_DEV_MARKET=${mode}`,
      `LOOMIX_DATA_ROOT=${quote}${LOOMIX_DATA_ROOT}${quote}`,
    ];
    writeFileSync(file, settings.join("\n") + "\n", { mode: 0o600, flag: "wx" });
  }
  return resources;
}

if (import.meta.main)
  console.log(await setupWorktree(process.cwd(), process.env.T3CODE_PROJECT_ROOT ?? process.cwd()));
