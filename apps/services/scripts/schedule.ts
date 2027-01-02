import type { Plugin } from "vite-plus";
import { marketCron, marketInterval } from "@loomix/schema/market";

export function marketSchedule(mode: string): Plugin {
  return {
    name: "loomix-market-schedule",
    configureServer(server) {
      const http = server.httpServer;
      if (!http) throw new Error("市集联调需要本地 HTTP 服务");
      const logger = server.config.logger;
      let timer: NodeJS.Timeout | undefined;
      const stop = new AbortController();
      http.once("close", () => {
        stop.abort();
        clearTimeout(timer);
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
          "/cdn-cgi/local/explorer/api/local/scheduled?worker=loomix-services";
        logger.info("市集 " + mode + " · 启动时及每 5 分钟运行采集");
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
