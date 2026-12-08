import fs from "node:fs";
import path from "node:path";
import { profile } from "../../profile.ts";
import type { ClientSnapshot } from "../../client/snapshot.ts";
import { PNG } from "pngjs";
import { digest } from "../../workflow/hashing.ts";
import { within } from "../../paths.ts";
import { readJson, writeJson } from "../../workflow/json.ts";
import { cachedDirectory } from "../cache.ts";
import { forEachConcurrent } from "../../workflow/concurrency.ts";
import type { IndexedAsset } from "../types.ts";
import { uniqueObjects, originalImageSchema } from "./model.ts";
import type { ImageObject, OriginalImage } from "./model.ts";
import { animeStudioExporter, type ImageExporter } from "./anime-studio.ts";

export function imageBatches(
  objects: readonly ImageObject[],
  index: readonly IndexedAsset[],
): ImageObject[][] {
  const groups = new Map<string, ImageObject[]>();
  for (const object of uniqueObjects(objects)) {
    const key = `${object.source}:${object.assetType}`;
    const group = groups.get(key) ?? [];
    group.push(object);
    groups.set(key, group);
  }

  const locations = new Map<string, Map<string, Set<string>>>();
  for (const { Source, Type, Name, Container, PathID } of index) {
    const key = `${Source}:${Type}`;
    if (!Name || !groups.has(key)) continue;
    const names = locations.get(key) ?? new Map<string, Set<string>>();
    const matches = names.get(Name) ?? new Set<string>();
    matches.add(`${Container}:${PathID}`);
    names.set(Name, matches);
    locations.set(key, names);
  }

  const batches: ImageObject[][] = [];
  for (const [key, group] of groups) {
    const names = locations.get(key);
    const normal: ImageObject[] = [];
    const isolated: ImageObject[][] = [];
    for (const object of group) {
      if ((names?.get(object.resourceName)?.size ?? 0) > 1) isolated.push([object]);
      else normal.push(object);
    }
    if (normal.length) batches.push(normal);
    batches.push(...isolated);
  }
  return batches;
}

export async function exportOriginals(options: {
  objects: readonly ImageObject[];
  index: readonly IndexedAsset[];
  cache: string;
  work: string;
  resolvePath: ClientSnapshot["resolvePath"];
  tool: string;
  implementation: string;
  jobs?: number;
  exporter?: ImageExporter;
}): Promise<OriginalImage[]> {
  const exporter = options.exporter ?? animeStudioExporter;
  const batches = imageBatches(options.objects, options.index);
  const directories: string[] = [];
  await forEachConcurrent(batches.entries(), options.jobs ?? 1, async ([index, objects]) => {
    directories[index] = await cachedDirectory(
      options.cache,
      {
        tool: options.tool,
        implementation: options.implementation,
        game: profile.animeGame,
        objects,
      },
      async (staging) => {
        const output = path.join(staging, "output");
        fs.mkdirSync(output);
        const receipt = await exporter({
          resolvePath: options.resolvePath,
          objects,
          destination: output,
        });
        if (receipt.size !== objects.length) throw new Error("Incomplete exporter receipt");
        const originals: OriginalImage[] = [];
        for (const object of objects) {
          const file = receipt.get(object.key);
          if (!file) throw new Error(`Missing export ${object.key}`);
          const bytes = fs.readFileSync(within(staging, path.relative(staging, file)));
          const png = PNG.sync.read(bytes, { checkCRC: true });
          if (!png.width || !png.height || png.data.length !== png.width * png.height * 4)
            throw new Error(`Invalid PNG ${object.key}`);
          const sha256 = digest(bytes);
          const target = `${sha256}.png`;
          fs.writeFileSync(path.join(staging, target), bytes);
          originals.push({
            object: object.key,
            file: target,
            sha256,
            width: png.width,
            height: png.height,
          });
        }
        fs.rmSync(output, { recursive: true, force: true });
        writeJson(path.join(staging, "originals.json"), originals);
      },
    );
  });
  const results: OriginalImage[] = [];
  for (const cache of directories) {
    fs.mkdirSync(path.join(options.work, "originals"), { recursive: true });
    for (const original of originalImageSchema
      .array()
      .parse(readJson(path.join(cache, "originals.json")))) {
      const file = `originals/${original.sha256}.png`;
      fs.copyFileSync(within(cache, original.file), path.join(options.work, file));
      results.push({ ...original, file });
    }
  }
  return results.sort((a, b) => a.object.localeCompare(b.object));
}
