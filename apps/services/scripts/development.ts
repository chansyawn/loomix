import { fileURLToPath } from "node:url";
import { readEnvironment } from "@loomix/resources/environment";
import { marketKey } from "../src/market/account.ts";

// 同一工作区的两个 Vite 服务只发现彼此注册的 Worker。
export const registryPath = fileURLToPath(new URL("../.wrangler/dev-registry", import.meta.url));

// 两端的 Vite 根目录都能访问工作区内的文件，显式排除本机会话与开发状态。
export const localDeny = [
  ".env",
  ".env.*",
  "*.{crt,pem}",
  "**/.git/**",
  ".dev.vars*",
  "**/.wrangler/**",
];

export async function developmentMarket(
  mode: string | undefined,
  file: string | URL = new URL("../.dev.vars", import.meta.url),
) {
  if (mode === "demo") return { mode, secrets: [] };
  if (mode !== "live") throw new Error("请在根目录 .env 中设置 LOOMIX_DEV_MARKET=demo 或 live");
  const { MARKET_KEY } = readEnvironment(file);
  if (!MARKET_KEY)
    throw new Error(
      "请按 apps/services/README.md 的本地联调说明，在 apps/services/.dev.vars 配置独立的 MARKET_KEY",
    );
  await marketKey({ MARKET_MODE: mode, MARKET_KEY });
  return { mode, secrets: ["MARKET_KEY"] };
}
