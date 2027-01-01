import { defineConfig } from "vite-plus";
import viteReact from "@vitejs/plugin-react";
import { cloudflare } from "@cloudflare/vite-plugin";
import { registryPath, localDeny } from "../market/scripts/development.ts";

export default defineConfig(({ command, mode, isPreview }) => {
  const local = command === "serve" && mode !== "test" && !isPreview;
  if (local) process.env.CLOUDFLARE_DEV_REGISTRY_PATH = registryPath;
  return {
    envDir: false,
    envPrefix: [],
    server: {
      host: "localhost",
      port: 3251,
      strictPort: true,
      cors: false,
      fs: {
        deny: localDeny,
      },
    },
    plugins: [
      mode !== "test" &&
        cloudflare({
          inspectorPort: false,
          remoteBindings: false,
          config: local
            ? {
                main: "server/local.ts",
                assets: { binding: "ASSETS", run_worker_first: ["/api/*"] },
              }
            : undefined,
        }),
      viteReact(),
    ],
  };
});
