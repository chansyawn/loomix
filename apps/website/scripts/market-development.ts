import path from "node:path";
import { rmSync } from "node:fs";
import { mkdtemp } from "node:fs/promises";
import type { Plugin } from "vite-plus";
import type { PluginConfig } from "@cloudflare/vite-plugin";
import { marketCron, marketInterval } from "@loomix/schema/market";
import { readEnvironment } from "@loomix/resources/environment";
import { developmentMarket } from "../../market/scripts/credentials.ts";
import { buildMarketCatalog } from "../../market/scripts/catalog.ts";
import { websiteRoot } from "./resource-config.ts";

export async function marketDevelopment() {
  const { mode, secrets, accounts } = await developmentMarket(readEnvironment().LOOMIX_DEV_MARKET);
  // Local Explorer 默认在机器上查找同名 Worker，其他工作区的调度不能串到这里。
  process.env.CLOUDFLARE_DEV_REGISTRY_PATH = path.join(
    websiteRoot,
    ".wrangler/dev-registry",
    String(process.pid),
  );
  await buildMarketCatalog("development");
  // 并行开发服务器重载辅助 Worker 时，Vite 会替换其他进程仍在使用的预构建文件。
  const cacheDir = await mkdtemp(path.join(websiteRoot, "node_modules/.vite-loomix-"));
  const config: PluginConfig = {
    auxiliaryWorkers: [
      {
        configPath: path.resolve(websiteRoot, "../market/wrangler.jsonc"),
        config: { vars: { MARKET_MODE: mode }, secrets: { required: secrets } },
        devOnly: true,
      },
    ],
    // 多个演示进程不能同时写同一份 SQLite。只有真实联调需要跨重启保留会话。
    persistState:
      mode === "live" ? { path: path.join(websiteRoot, ".wrangler/state/live") } : false,
    remoteBindings: false,
  };
  return { config, schedule: marketSchedule(mode, accounts, cacheDir) };
}

function marketSchedule(mode: string, accounts: string[], cacheDir: string): Plugin {
  return {
    name: "loomix-market-schedule",
    config: () => ({ cacheDir }),
    configureServer(server) {
      const http = server.httpServer;
      if (!http) throw new Error("市集联调需要本地 HTTP 服务");
      const logger = server.config.logger;
      let timer: NodeJS.Timeout | undefined;
      const stop = new AbortController();
      // 终端中断时 Vite 可能直接退出，异步删除还没结束就会留下整份预构建缓存。
      function cleanup() {
        stop.abort();
        clearTimeout(timer);
        try {
          rmSync(cacheDir, { recursive: true, force: true });
        } catch {
          logger.warn("未能清理本次开发服务的依赖缓存");
        }
      }
      process.once("exit", cleanup);
      http.once("close", () => {
        process.off("exit", cleanup);
        cleanup();
      });
      http.once("listening", () => {
        const address = http.address();
        if (!address || typeof address === "string") throw new Error("缺少本地端口");
        const host = address.family === "IPv6" ? "[::1]" : "127.0.0.1";
        const endpoint =
          "http://" +
          host +
          ":" +
          address.port +
          "/cdn-cgi/local/explorer/api/local/scheduled?worker=loomix-market";
        logger.info("市集 " + mode + " · " + accounts.join(" / ") + " · 启动时及每 5 分钟运行采集");
        async function tick() {
          try {
            // 通过本地 Cloudflare 运行时投递真实 scheduled 事件，无需添加公网触发路由。
            const response = await fetch(endpoint, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "X-Miniflare-Explorer-No-Aggregate": "true",
              },
              body: JSON.stringify({ cron: marketCron }),
              signal: stop.signal,
              redirect: "error",
            });
            const data = (await response.json()) as {
              success: boolean;
              result?: { outcome: string };
            };
            if (!response.ok || !data.success || data.result?.outcome !== "ok")
              throw new Error("scheduled");
          } catch {
            if (!stop.signal.aborted)
              logger.error("市集本地调度失败，请检查开发服务器与 Worker 日志");
          } finally {
            if (!stop.signal.aborted)
              timer = setTimeout(tick, marketInterval - (Date.now() % marketInterval));
          }
        }
        void tick();
      });
    },
  };
}
