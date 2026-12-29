import { cp } from "node:fs/promises";
import path from "node:path";
import type { Plugin } from "vite-plus";
import { validateWebsiteResources } from "@loomix/resources/website-resources";
import { localResourceMiddleware } from "./local-resource-server.ts";

export async function copyLocalResources(
  directory: string,
  output: string,
  packageId?: string,
): Promise<void> {
  await validateWebsiteResources(directory);
  await cp(
    directory,
    path.join(output, "resources", ...(packageId ? ["releases", packageId] : [])),
    {
      recursive: true,
      errorOnExist: true,
      force: false,
    },
  );
}

export function localResources(
  directory: string,
  resourceRoot = directory,
  packageId?: string,
): Plugin {
  return {
    name: "local-resources",
    configureServer(server) {
      server.middlewares.use(localResourceMiddleware(resourceRoot));
    },
    configurePreviewServer(server) {
      // 预览的静态文件服务会忽略视频 Range。复用分段读取，并只提供本次构建的资源副本。
      const { root, environments } = server.config;
      const resources = path.resolve(root, environments.client.build.outDir, "resources");
      server.middlewares.use(localResourceMiddleware(resources));
    },
    writeBundle: {
      sequential: true,
      async handler(options) {
        if (this.environment.name !== "client") return;
        if (!options.dir) throw new Error("Local resources require a client output directory");
        await copyLocalResources(directory, options.dir, packageId);
      },
    },
  };
}
