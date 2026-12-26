import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { profile } from "../../profile.ts";
import type { ClientSnapshot } from "../../client/snapshot.ts";
import { within } from "../../paths.ts";
import { readJson, writeJson } from "../../workflow/json.ts";
import { removeWithin } from "../../workflow/fs.ts";
import type { AssetMapAsset } from "../../client/asset-map.ts";
import type { ConfigSource as EnvironmentConfigSource } from "../../environment/config-source.ts";
import { exportBinData } from "./decode/bin-assets.ts";
import { readConfigAssets, withConfigAssets, writeFixedConfigs } from "./decode/config-assets.ts";
import { ObbReader } from "./decode/obb.ts";
import { decodeTextMap } from "./decode/textmap.ts";
import { indexTables, Tables } from "./decode/tables.ts";
import type { ConfigFile, ConfigSource, IndexedAsset } from "../types.ts";
import { writeDyeingInputs } from "./hair-dyeing/inputs.ts";
import { writeStarseaInputs } from "./starsea/inputs.ts";
import { writeVignetteDiscovery } from "./vignettes/inputs.ts";

interface DecodeOptions {
  work: string;
  environment: string;
  resolvePath: ClientSnapshot["resolvePath"];
  jobs: number;
}

function freezeConfig(environment: string, prepared: string, gameRoot: string): ConfigSource {
  const source = readJson<EnvironmentConfigSource>(path.join(environment, "config-source.json"));
  const files: ConfigFile[] = source.files.map((file) => {
    const original = within(gameRoot, file.path);
    const bytes = fs.readFileSync(original);
    const sha256 = crypto.createHash("sha256").update(bytes).digest("hex");
    if (sha256 !== file.sha256) throw new Error(`Config source changed: ${file.path}`);
    const local = path.join(prepared, path.basename(file.path));
    fs.copyFileSync(original, local);
    return {
      file: path.basename(file.path),
      exists: true,
      size: bytes.length,
      md5: file.md5,
      sha256,
      matchesManifest: true,
    };
  });
  const relativeDirectory = source.relativeDirectory;
  const config: ConfigSource = {
    dataRevision: source.dataRevision,
    relativeDirectory,
    files,
    dataBundles: source.dataBundles.map((bundle) => `${profile.paths.gameRoot}/${bundle.path}`),
  };
  writeJson(path.join(prepared, "active-config-source.json"), config);
  return config;
}

export async function prepareSource({
  work,
  environment,
  resolvePath,
  jobs,
}: DecodeOptions): Promise<void> {
  const prepared = path.join(work, "prepared");
  removeWithin(prepared, work);
  removeWithin(path.join(work, "bindata"), work);
  fs.mkdirSync(prepared, { recursive: true });

  const config = freezeConfig(environment, prepared, resolvePath(profile.paths.gameRoot));
  const reader = new ObbReader(path.join(prepared, "ed.obb"));
  writeJson(path.join(prepared, "obb-table-index.json"), indexTables(reader));
  const textmap = decodeTextMap(reader);
  writeJson(path.join(prepared, "textmap-zh-en.json"), {
    source: `${config.relativeDirectory}/ed.obb`,
    rootField: profile.roots.textmap,
    ...textmap,
  });

  const assets = readJson<AssetMapAsset[]>(path.join(environment, "asset-index.json"));
  writeJson(path.join(prepared, "asset-index.json"), assets);
  const textures: IndexedAsset[] = assets.filter((asset) => asset.Type === "Texture2D");
  const sprites: IndexedAsset[] = assets.filter((asset) => asset.Type === "Sprite");
  writeJson(path.join(prepared, "textures.json"), textures);
  writeJson(path.join(prepared, "sprites.json"), sprites);

  writeJson(
    path.join(work, "bindata-manifest.json"),
    await exportBinData(assets, work, resolvePath),
  );
  await withConfigAssets(
    readConfigAssets(work, assets),
    work,
    resolvePath,
    async (exported) => {
      writeDyeingInputs(work, new ObbReader(path.join(prepared, "cs.obb")), exported);
      writeVignetteDiscovery(work, exported);
      writeFixedConfigs(work, exported);
      await writeStarseaInputs(work, openSource(work), assets, exported, resolvePath, jobs);
    },
    jobs,
  );
}

export function openSource(work: string): Tables {
  return new Tables(path.join(work, "prepared"));
}
