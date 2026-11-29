import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { exportAssets } from "../../../client/anime-studio/index.ts";
import type { ClientSnapshot } from "../../../client/snapshot.ts";
import { profile } from "../../../profile.ts";
import { readJson } from "../../../workflow/json.ts";
import type { BinDataAsset, IndexedAsset } from "../../types.ts";

export const binDataNames = new Set([
  ...Object.values(profile.binData),
  ...profile.friendshipChapters.flatMap(({ asset, entries }) => [asset, ...entries]),
]);

export async function exportBinData(
  assets: IndexedAsset[],
  work: string,
  resolvePath: ClientSnapshot["resolvePath"],
): Promise<BinDataAsset[]> {
  const selected: BinDataAsset[] = [];
  for (const name of binDataNames) {
    const variants = assets.filter(
      (asset) => asset.Type === "MiHoYoBinData" && asset.Name === name,
    );
    const overlay = variants.filter((asset) => /[\\/]Persistent[\\/]/i.test(asset.Source));
    const preferred = overlay.length ? overlay : variants;
    assert.equal(preferred.length, 1, `Missing/ambiguous BinData ${name}`);
    selected.push({ ...preferred[0]!, Name: name, file: `bindata/MiHoYoBinData/${name}.json` });
  }
  for (const source of new Set(selected.map((entry) => entry.Source))) {
    const names = selected.filter((entry) => entry.Source === source).map((entry) => entry.Name);
    await exportAssets({
      input: resolvePath(source),
      output: path.join(work, "bindata"),
      game: profile.animeGame,
      types: ["MiHoYoBinData"],
      names: [`^(${names.join("|")})$`],
      logFile: path.join(work, "logs", `bindata-${names[0]}.log`),
    });
  }
  for (const entry of selected) readJson(path.join(work, entry.file));
  return selected;
}

export async function verifyBinDataExport(
  source: string,
  assets: IndexedAsset[],
  resolvePath: ClientSnapshot["resolvePath"],
) {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "loomix-verify-bindata-"));
  try {
    const selected = await exportBinData(assets, work, resolvePath);
    assert.deepEqual(selected, readJson(path.join(source, "bindata-manifest.json")));
    for (const { file } of selected)
      assert.ok(
        fs.readFileSync(path.join(work, file)).equals(fs.readFileSync(path.join(source, file))),
        `Frozen BinData ${file}`,
      );
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
}
