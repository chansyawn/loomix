import { defineConfig, lazyPlugins } from "vite-plus";
import viteReact from "@vitejs/plugin-react";
import { cloudflare } from "@cloudflare/vite-plugin";
import { readEnvironment } from "@loomix/resources/environment";
import { buildMarketCatalog } from "./scripts/catalog.ts";
import { localDeny, registryPath } from "../../scripts/vite-development.ts";
import { developmentMarket } from "./scripts/development.ts";
import { marketSchedule } from "./scripts/schedule.ts";

export default defineConfig(({ command, mode, isPreview }) => ({
  envDir: false,
  envPrefix: [],
  build: { outDir: "dist/client" },
  server: {
    host: "localhost",
    port: 3251,
    strictPort: true,
    cors: false,
    fs: { deny: localDeny },
  },
  plugins: lazyPlugins(async () => {
    if (mode === "test") return [];
    // 生产构建只让 Vite 打包管理页面，Worker 由 Wrangler 直接构建。
    if (command !== "serve" || isPreview) return [viteReact()];
    const { mode: marketMode, key } = await developmentMarket(readEnvironment());
    // 仅向当前开发服务的 Wrangler 注入声明的密钥，避免把整个根目录配置传给 Worker。
    if (key) process.env.MARKET_COOKIE_KEY = key;
    else delete process.env.MARKET_COOKIE_KEY;
    process.env.CLOUDFLARE_DEV_REGISTRY_PATH = registryPath;
    await buildMarketCatalog("development");
    return [
      cloudflare({
        inspectorPort: false,
        remoteBindings: false,
        persistState: marketMode === "live" ? { path: ".wrangler/state/live" } : false,
        config: {
          main: "src/local.ts",
          assets: { binding: "ASSETS", run_worker_first: ["/api/*"] },
          vars: { MARKET_MODE: marketMode },
          secrets: { required: key ? ["MARKET_COOKIE_KEY"] : [] },
        },
      }),
      marketSchedule(marketMode),
      viteReact(),
    ];
  }),
}));
