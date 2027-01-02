import { localDeny, registryPath } from "../../scripts/vite-development.ts";
import { paraglideVitePlugin } from "@inlang/paraglide-js";
import { existsSync } from "node:fs";
import path from "node:path";
import { paraglideBuildOptions, paraglideOptions } from "./paraglide.config.ts";
import { defineConfig, type Plugin } from "vite-plus";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import { cloudflare } from "@cloudflare/vite-plugin";

import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import svgr from "vite-plugin-svgr";
import { lazyPlugins } from "vite-plus";
import { localResources } from "./scripts/local-resources.ts";
import { resourceProxy } from "./scripts/resource-proxy.ts";
import { buildSiteIndex, siteIndex } from "./scripts/site-index.ts";
import {
  localResourceBinding,
  requireRemoteResources,
  resolveResourceConfig,
} from "@loomix/resources/resource-config";
import { builtResourceBindingFile } from "./scripts/built-resource.ts";
import type { ResourceBinding } from "@loomix/resources/resource-address-config";
import {
  omnidexShardStarts,
  websiteViewLocales,
  WEBSITE_RESOURCE_FORMAT_VERSION,
} from "@loomix/schema/website-resources";
import { websiteMonitoring } from "./scripts/monitoring-config.ts";
import { prerenderPages } from "./src/features/site-seo/prerender.ts";

const initialChunks = [
  {
    name: "react",
    tags: ["$initial" as const],
    test: /node_modules\/(react|react-dom|scheduler)\//,
    priority: 1,
  },
  { name: "messages", tags: ["$initial" as const], test: /\/\.paraglide-build\//, priority: 1 },
  { name: "vendor", tags: ["$initial" as const], test: /node_modules/, minShareCount: 2 },
  { name: "shared", tags: ["$initial" as const], minShareCount: 2 },
];

const excludeDevPages: Plugin = {
  name: "website-exclude-dev-pages",
  apply: "build",
  enforce: "pre",
  transform: {
    filter: { id: /\/src\/app\/styles\.css(?:\?|$)/, code: /@import\b/ },
    handler(css) {
      return `${css}\n@source not "../features/dev";`;
    },
  },
  generateBundle(_, bundle) {
    for (const output of Object.values(bundle)) {
      if (output.type !== "chunk") continue;
      const module = output.moduleIds.find((id) => id.includes("/src/features/dev/"));
      if (module || output.code.includes("/dev/design")) {
        this.error(`构建产物 ${output.fileName} 包含开发页面：${module ?? "/dev/design"}`);
      }
    }
  },
};

const config = defineConfig(({ mode, command, isPreview }) => {
  const paraglide = command === "build" ? paraglideBuildOptions : paraglideOptions;
  return {
    envDir: false,
    // Tailwind 在生产构建时也通过该选项决定是否生成 CSS 源码映射。
    css: { devSourcemap: command === "build" },
    server: {
      fs: {
        deny: localDeny,
      },
    },
    envPrefix: [],
    environments: {
      client: {
        build: {
          rolldownOptions: {
            output: { codeSplitting: { groups: initialChunks } },
          },
        },
      },
    },
    run: {
      tasks: {
        "generate-icons": { command: "node scripts/generate-icons.ts", cache: false },
        "check-i18n": {
          command: [
            "node scripts/check-message-sources.ts",
            "inlang check --project ./project.inlang --missing-translations --empty-translations --empty-variants --missing-variables --unknown-variables --missing-markup --missing-variants --missing-selectors",
          ],
          cache: false,
        },
        "audit-unused-messages": {
          command: "inlang check --project ./project.inlang --unused-messages --source src scripts",
          cache: false,
        },
        "verify-build": { command: "node scripts/verify-build.ts", cache: false },
        "verify-contracts": { command: "node scripts/verify-contracts.ts", cache: false },
        deploy: {
          command: "node scripts/built-resource.ts && node scripts/deploy.ts",
          cache: false,
        },
        "verify-deployment": {
          command: [
            "vp run website#build",
            "vp run website#verify-build",
            "vp run website#deploy:check",
          ],
          cwd: "../..",
          cache: false,
        },
        verify: {
          command: ["vp run --workspace-root validate", "vp run website#verify-deployment"],
          cwd: "../..",
          cache: false,
        },
        release: {
          command: ["vp run website#verify", "vp run website#deploy"],
          cwd: "../..",
          cache: false,
        },
        "deploy:check": {
          command: "node scripts/built-resource.ts --local && node scripts/deploy.ts --dry-run",
          cache: false,
        },
      },
    },
    test: { setupFiles: ["./src/features/name-search/setup.ts"] },
    resolve: { tsconfigPaths: true, alias: { "@/paraglide": paraglide.outdir } },
    plugins: lazyPlugins(async () => {
      // 任务发现也会加载本文件，资源与监控配置只在启动实际 Vite 环境时解析。
      // TanStack 预渲染重新加载配置时未传递构建模式，按本次客户端产物识别本地资源。
      const output = isPreview && process.env.TSS_CLIENT_OUTPUT_DIR;
      const localPreview =
        output &&
        process.env.TSS_PRERENDERING === "true" &&
        existsSync(path.join(output, "resources")) &&
        !existsSync(path.join(output, builtResourceBindingFile));
      const resources = resolveResourceConfig(localPreview ? "local-resources" : mode);
      if (command === "serve" && !isPreview && mode !== "test")
        process.env.CLOUDFLARE_DEV_REGISTRY_PATH = registryPath;
      const indexes = command === "build" ? await buildSiteIndex(resources) : undefined;
      const proxy =
        command === "serve" && resources.source === "remote"
          ? resourceProxy(resources.resourceBaseUrl)
          : undefined;
      const binding: ResourceBinding =
        mode === "test"
          ? {
              formatVersion: WEBSITE_RESOURCE_FORMAT_VERSION,
              locale: "zh-CN",
              gameVersion: "test",
              dataRevision: 1,
              resourceRevision: 1,
              omnidexShardStarts: omnidexShardStarts(
                websiteViewLocales.map((locale) => ({ path: `${locale}/omnidex/details/1.json` })),
              ),
            }
          : resources.source === "local"
            ? localResourceBinding(resources.directory)
            : {
                formatVersion: resources.formatVersion,
                locale: resources.locale,
                gameVersion: resources.gameVersion,
                dataRevision: resources.dataRevision,
                resourceRevision: resources.resourceRevision,
                publishedAt: resources.publishedAt,
                omnidexShardStarts: resources.omnidexShardStarts,
              };
      const monitoring =
        command === "build" ? websiteMonitoring(mode, resources.resourceBaseUrl) : null;
      return [
        {
          name: "website-resource-binding",
          config: () => ({
            environments: { client: { build: { sourcemap: monitoring ? "hidden" : false } } },
            define: {
              __WEBSITE_RESOURCE_BINDING__: JSON.stringify(binding),
              __WEBSITE_MONITORING__: JSON.stringify(monitoring?.config ?? null),
              "import.meta.env.VITE_RESOURCE_BASE_URL": JSON.stringify(
                proxy ? "/resources/" : resources.resourceBaseUrl,
              ),
            },
          }),
          configureServer(server) {
            if (proxy) server.middlewares.use(proxy);
          },
          generateBundle() {
            if (resources.source !== "remote" || this.environment.name !== "client") return;
            this.emitFile({
              type: "asset",
              fileName: builtResourceBindingFile,
              source: JSON.stringify(requireRemoteResources(resources)),
            });
          },
        } satisfies Plugin,
        siteIndex(resources, indexes),
        resources.source === "local" &&
          localResources(resources.directory, resources.resourceRoot, resources.packageId),
        paraglideVitePlugin(paraglide),
        excludeDevPages,
        tailwindcss(),
        mode !== "test" &&
          cloudflare({
            viteEnvironment: { name: "ssr" },
            remoteBindings: false,
            persistState: false,
          }),
        tanstackStart({
          pages: indexes?.pages.flatMap(prerenderPages) ?? [],
          prerender: {
            enabled: true,
            autoStaticPathsDiscovery: false,
            crawlLinks: false,
            concurrency: 4,
            failOnError: true,
            retryCount: 2,
            headers: { Accept: "text/html" },
          },
        }),
        svgr(),
        viteReact({ compiler: true }),
        ...(monitoring?.plugins ?? []),
      ];
    }),
  };
});

export default config;
