import { copyFile, mkdir, readdir, rename, rm } from "node:fs/promises";
import path from "node:path";
import type { Plugin } from "vite-plus";
import { websiteRoot } from "./resource-config.ts";

export function stagePreviewSourceMaps(): Plugin {
  return {
    name: "website-preview-source-maps",
    applyToEnvironment: (environment) => environment.name === "client",
    async writeBundle({ dir }) {
      if (!dir) throw new Error("Missing client output directory");
      const staging = path.join(websiteRoot, "dist/preview-source-maps");
      await rm(staging, { recursive: true, force: true });
      const files = await readdir(dir, { recursive: true, encoding: "utf8" });
      const maps = files.filter((file) => file.endsWith(".map"));
      if (!maps.some((file) => file.endsWith(".js.map")))
        throw new Error("Missing preview JavaScript source maps");
      await Promise.all(
        maps.map(async (map) => {
          const target = path.join(staging, map);
          await mkdir(path.dirname(target), { recursive: true });
          await rename(path.join(dir, map), target);
          if (map.endsWith(".js.map")) {
            const script = map.slice(0, -4);
            await copyFile(path.join(dir, script), path.join(staging, script));
          }
        }),
      );
    },
  };
}
