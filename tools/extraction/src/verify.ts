import { readManifest, resolveStage, verifyStageInputs } from "./workflow/manifest.ts";
import type { StageLocation, StageManifest } from "./workflow/manifest.ts";
import { verifyEnvironment } from "./environment/verify.ts";
import { verifyExtraction } from "./extraction/verify.ts";
import { verifyUnchangedExtraction } from "./extraction/bundle.ts";
import { assertPackageFileSet, verifySealedResourcePackage } from "./resource-package/verify.ts";
import { defaultExportJobs } from "./workflow/concurrency.ts";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { openClientSnapshot } from "./client/snapshot.ts";
import { profile } from "./profile.ts";
import { profileHash } from "./workflow/identity.ts";
import { verifyDyeingExport } from "./extraction/source/hair-dyeing/inputs.ts";
import { verifyVignetteDiscoveryExport } from "./extraction/source/vignettes/inputs.ts";
import { verifyGlennsShopUiExport } from "./extraction/source/catalog/purchases/glenns-ui.ts";
import { verifyBinDataExport } from "./extraction/source/decode/bin-assets.ts";
import { readConfigAssets, withConfigAssets } from "./extraction/source/decode/config-assets.ts";
import { readJson } from "./workflow/json.ts";
import type { ConfigSource } from "./environment/config-source.ts";
import type { IndexedAsset } from "./extraction/types.ts";

async function readCurrentPackage({
  directory,
  id,
}: StageLocation): Promise<StageManifest<"resource-package">> {
  const manifest = await readManifest(directory, "resource-package", id);
  if (manifest.profileHash !== profileHash)
    throw new Error("Resource package profile differs from the current profile; run refresh");
  return manifest;
}

async function verifyExtractionEnvironment(extraction: StageManifest<"extraction">) {
  const { directory, id } = resolveStage("environment", extraction.inputs.id);
  const manifest = await verifyEnvironment(directory, id);
  await verifyStageInputs(extraction, directory, manifest);
  return { directory, manifest };
}

export interface FreshPackageVerification {
  package: StageManifest<"resource-package">;
  extraction: StageManifest<"extraction">;
}

export async function verifyFreshResourcePackage(
  resourcePackage: StageLocation,
  verification: FreshPackageVerification,
): Promise<StageManifest<"resource-package">> {
  const manifest = await readCurrentPackage(resourcePackage);
  assert.deepEqual(manifest, verification.package, "Sealed resource package manifest changed");
  assertPackageFileSet(resourcePackage.directory, manifest.outputs.map((file) => file.path).sort());
  const extraction = resolveStage("extraction", manifest.inputs.id);
  await verifyUnchangedExtraction(extraction.directory, verification.extraction);
  await verifyExtractionEnvironment(verification.extraction);
  await verifyStageInputs(manifest, extraction.directory, verification.extraction);
  return manifest;
}

export async function verifyResourcePackage(
  resourcePackage: StageLocation,
  { reexportClientSources = false, jobs = defaultExportJobs } = {},
): Promise<StageManifest<"resource-package">> {
  const manifest = await readCurrentPackage(resourcePackage);
  const extractionStage = resolveStage("extraction", manifest.inputs.id);
  const extraction = await verifyExtraction(extractionStage.directory, extractionStage.id);
  const { directory: environmentDirectory, manifest: environment } =
    await verifyExtractionEnvironment(extraction.manifest);
  if (reexportClientSources) {
    const snapshot = openClientSnapshot(environment.clientSnapshotId);
    const config = readJson<ConfigSource>(path.join(environmentDirectory, "config-source.json"));
    const active = (name: string) => {
      const file = config.files.find((entry) => path.basename(entry.path) === name);
      assert.ok(file, `Missing active ${name}`);
      return snapshot.resolvePath(`${profile.paths.gameRoot}/${file.path}`);
    };
    const source = path.join(extractionStage.directory, "source");
    const index = readJson<IndexedAsset[]>(path.join(environmentDirectory, "asset-index.json"));
    const work = fs.mkdtempSync(path.join(os.tmpdir(), "loomix-verify-config-"));
    try {
      await withConfigAssets(
        readConfigAssets(source, index),
        work,
        snapshot.resolvePath,
        (exported) => {
          verifyDyeingExport(source, { cs: active("cs.obb"), ed: active("ed.obb") }, exported);
          verifyVignetteDiscoveryExport(source, exported);
          verifyGlennsShopUiExport(source, exported);
        },
        jobs,
      );
    } finally {
      fs.rmSync(work, { recursive: true, force: true });
    }
    await verifyBinDataExport(source, index, snapshot.resolvePath);
  }
  await verifySealedResourcePackage(resourcePackage.directory, manifest, extraction);
  return manifest;
}
