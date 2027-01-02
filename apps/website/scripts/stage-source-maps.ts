import { mkdir, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Plugin } from "vite-plus";
import { websiteRoot } from "@loomix/resources/resource-config";

export async function stageScript(source: string, target: string) {
  const script = await readFile(source, "utf8");
  await writeFile(target, script);
  const published = script.replace(/\n\/\/# debugId=[\da-f-]{36}$/, "");
  if (published !== script) await writeFile(source, published);
}

export function stageSourceMaps(): Plugin {
  return {
    name: "website-source-maps",
    applyToEnvironment: (environment) => environment.name === "client",
    async writeBundle({ dir }) {
      if (!dir) throw new Error("Missing client output directory");
      const staging = path.join(websiteRoot, "dist/source-maps");
      await rm(staging, { recursive: true, force: true });
      const files = await readdir(dir, { recursive: true, encoding: "utf8" });
      const maps = files.filter((file) => file.endsWith(".map"));
      if (!maps.some((file) => file.endsWith(".js.map")))
        throw new Error("Missing JavaScript source maps");
      await Promise.all(
        maps.map(async (map) => {
          const target = path.join(staging, map);
          await mkdir(path.dirname(target), { recursive: true });
          await rename(path.join(dir, map), target);
          if (map.endsWith(".js.map")) {
            const script = map.slice(0, -4);
            await stageScript(path.join(dir, script), path.join(staging, script));
          }
        }),
      );
    },
  };
}
