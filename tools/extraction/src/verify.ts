import { readManifestHeader, resolveStage, verifyStageInputs } from "./workflow/manifest.ts";
import type { StageLocation, StageManifest } from "./workflow/manifest.ts";
import { verifyEnvironment } from "./environment/verify.ts";
import { verifyCandidate } from "./extraction/verify.ts";
import { readVerifiedExtraction, verifyUnchangedExtraction } from "./extraction/bundle.ts";
import type { ExtractionStage } from "./extraction/build.ts";
import {
  assertPackageFileSet,
  verifyPackageReports,
  verifySealedResourcePackage,
} from "./resource-package/verify.ts";
import { defaultExportJobs } from "./workflow/concurrency.ts";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { openClientSnapshot } from "./client/snapshot.ts";
import type { SnapshotCheckpoint } from "./client/snapshot.ts";
import { profile } from "./profile.ts";
import { profileHash } from "./workflow/identity.ts";
import { openSource } from "./extraction/source/decode.ts";
import { verifyStarseaExport, writeStarseaInputs } from "./extraction/source/starsea/inputs.ts";
import { verifyDyeingExport } from "./extraction/source/hair-dyeing/inputs.ts";
import { verifyVignetteDiscoveryExport } from "./extraction/source/vignettes/inputs.ts";
import { verifyBinDataExport } from "./extraction/source/decode/bin-assets.ts";
import { verifyVideosExport } from "./extraction/videos/export.ts";
import {
  readConfigAssets,
  verifyFixedConfigs,
  withConfigAssets,
} from "./extraction/source/decode/config-assets.ts";
import { readJson } from "./workflow/json.ts";
import type { ConfigSource } from "./environment/config-source.ts";
import type { IndexedAsset } from "./extraction/types.ts";

function readCurrentPackage({ directory, id }: StageLocation): StageManifest<"resource-package"> {
  const manifest = readManifestHeader(directory, "resource-package", id);
  if (manifest.profileHash !== profileHash)
    throw new Error("Resource package profile differs from the current profile; run refresh");
  return manifest;
}

async function verifyExtractionEnvironment(
  extraction: StageManifest<"extraction">,
  checkpoint?: SnapshotCheckpoint,
) {
  const { directory, id } = resolveStage("environment", extraction.inputs.id);
  const manifest = await verifyEnvironment(directory, id, checkpoint);
  await verifyStageInputs(extraction, directory, manifest);
  return { directory, manifest };
}

export interface PackageVerification {
  package: StageManifest<"resource-package">;
  extraction: ExtractionStage;
}

export async function verifyPackageForInstallation(
  resourcePackage: StageLocation,
  verification: PackageVerification,
): Promise<StageManifest<"resource-package">> {
  const manifest = readCurrentPackage(resourcePackage);
  assert.deepEqual(manifest, verification.package, "Sealed resource package manifest changed");
  assertPackageFileSet(resourcePackage.directory, manifest.outputs.map((file) => file.path).sort());
  // 网站文件将在替换前直接对安装副本校验。
  await verifyPackageReports(resourcePackage.directory, manifest);
  const extraction = resolveStage("extraction", manifest.inputs.id);
  const { bundle, accepted, snapshotCheckpoint } = verification.extraction;
  if (bundle.manifest.id !== extraction.id || bundle.directory !== extraction.directory)
    throw new Error("Extraction identity changed before installation");
  await verifyUnchangedExtraction(extraction.directory, bundle.manifest);
  if (!accepted) verifyCandidate(bundle);
  await verifyExtractionEnvironment(bundle.manifest, snapshotCheckpoint);
  await verifyStageInputs(manifest, extraction.directory, bundle.manifest);
  return manifest;
}

export async function verifyResourcePackage(
  resourcePackage: StageLocation,
  { reexportClientSources = false, jobs = defaultExportJobs } = {},
): Promise<StageManifest<"resource-package">> {
  const manifest = readCurrentPackage(resourcePackage);
  const extractionStage = resolveStage("extraction", manifest.inputs.id);
  const extraction = await readVerifiedExtraction(extractionStage.directory, extractionStage.id);
  verifyCandidate(extraction);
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
        async (exported) => {
          verifyDyeingExport(source, { cs: active("cs.obb"), ed: active("ed.obb") }, exported);
          verifyVignetteDiscoveryExport(source, exported);
          verifyFixedConfigs(source, exported);
          await writeStarseaInputs(
            work,
            openSource(source),
            index,
            exported,
            snapshot.resolvePath,
            jobs,
          );
          verifyStarseaExport(source, work);
        },
        jobs,
      );
    } finally {
      fs.rmSync(work, { recursive: true, force: true });
    }
    await verifyBinDataExport(source, index, snapshot.resolvePath);
    const sourceHashes = new Map(snapshot.files.map(({ path, sha256 }) => [path, sha256]));
    verifyVideosExport(
      extractionStage.directory,
      extraction.clientReadRecords.lifeGuide.videos,
      (source) => sourceHashes.get(source),
    );
  }
  await verifySealedResourcePackage(resourcePackage.directory, manifest, extraction);
  return manifest;
}
