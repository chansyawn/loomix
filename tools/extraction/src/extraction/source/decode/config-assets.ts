import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { exportAssets } from "../../../client/anime-studio/index.ts";
import type { ClientSnapshot } from "../../../client/snapshot.ts";
import { profile } from "../../../profile.ts";
import { forEachConcurrent } from "../../../workflow/concurrency.ts";
import { digest } from "../../../workflow/hashing.ts";
import { readJson } from "../../../workflow/json.ts";
import type { ConfigSource, IndexedAsset } from "../../types.ts";

export const configAssetName = /^[a-f0-9]{8}$/;
const configAssetType = "MiHoYoBinData";

export function readConfigAssets(work: string, index: readonly IndexedAsset[]): IndexedAsset[] {
  const config = readJson<ConfigSource>(path.join(work, "prepared/active-config-source.json"));
  assert.ok(config.dataBundles.length, "Missing frozen data bundle paths");
  const packages = new Set(config.dataBundles);
  return index.filter(
    (asset) =>
      asset.Type === configAssetType &&
      configAssetName.test(asset.Name ?? "") &&
      packages.has(asset.Source),
  );
}

export interface ExportedConfigAsset {
  name: string;
  source: string;
  pathId: string;
  file: string;
}

const frozenConfigs = {
  glennsShopUi: { name: profile.purchases.glennsShopUi, file: "prepared/glenns-shop-ui.json" },
  areaLoad: { name: profile.areaLoad.asset, file: "prepared/area-load.json" },
};

function exportedFile(assets: readonly ExportedConfigAsset[], name: string) {
  const matches = assets.filter((asset) => asset.name === name);
  assert.equal(matches.length, 1, `Exact config asset ${name}`);
  return matches[0]!.file;
}

export function writeConfigJson(work: string, assets: readonly ExportedConfigAsset[]) {
  for (const { name, file } of Object.values(frozenConfigs))
    fs.copyFileSync(exportedFile(assets, name), path.join(work, file));
}

export function verifyConfigJsonExport(work: string, assets: readonly ExportedConfigAsset[]) {
  for (const { name, file } of Object.values(frozenConfigs)) {
    assert.ok(
      fs.readFileSync(path.join(work, file)).equals(fs.readFileSync(exportedFile(assets, name))),
      `Frozen config bytes ${file}`,
    );
  }
}

export function readConfigJson(
  work: string,
  assets: readonly IndexedAsset[],
  key: keyof typeof frozenConfigs,
) {
  const { name, file } = frozenConfigs[key];
  const matches = readConfigAssets(work, assets).filter((asset) => asset.Name === name);
  assert.equal(matches.length, 1, `Exact config locator ${name}`);
  const asset = matches[0]!;
  const bytes = fs.readFileSync(path.join(work, file));
  const value: unknown = JSON.parse(bytes.toString());
  const source = {
    kind: "assetJson",
    file,
    source: asset.Source,
    pathId: asset.PathID,
    sha256: digest(bytes),
  } as const;
  return { value, source };
}

export async function withConfigAssets<T>(
  assets: readonly IndexedAsset[],
  work: string,
  resolvePath: ClientSnapshot["resolvePath"],
  use: (entries: readonly ExportedConfigAsset[]) => T,
  jobs: number,
): Promise<T> {
  const packages = new Map<string, IndexedAsset[]>();
  for (const asset of assets) {
    const entries = packages.get(asset.Source) ?? [];
    entries.push(asset);
    packages.set(asset.Source, entries);
  }
  if (!packages.size) throw new Error("No indexed data bundle configuration objects");
  const staging = fs.mkdtempSync(path.join(work, "config-export-"));
  try {
    const exported: ExportedConfigAsset[][] = [];
    await forEachConcurrent(
      [...packages.keys()].sort().entries(),
      jobs,
      async ([index, source]) => {
        const output = path.join(staging, String(index));
        await exportAssets({
          input: resolvePath(source),
          output,
          game: profile.animeGame,
          types: [configAssetType],
          names: [configAssetName.source],
          logFile: path.join(work, "logs", `config-objects-${index}.log`),
        });
        const directory = path.join(output, configAssetType);
        const jsonFiles = new Set(fs.readdirSync(directory));
        const entries: ExportedConfigAsset[] = [];
        for (const { Name: name, PathID: pathId } of packages.get(source)!) {
          const basename = `${name}.json`;
          if (name && jsonFiles.has(basename))
            entries.push({ name, source, pathId, file: path.join(directory, basename) });
        }
        exported[index] = entries;
      },
    );
    return await use(exported.flat().sort((left, right) => left.name.localeCompare(right.name)));
  } finally {
    fs.rmSync(staging, { recursive: true, force: true });
  }
}
