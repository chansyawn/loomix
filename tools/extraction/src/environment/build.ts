import fs from "node:fs";
import path from "node:path";
import { FORMAT_VERSION } from "@loomix/schema/common";
import { buildAssetIndex } from "../client/asset-map.ts";
import { binDataNames } from "../extraction/source/decode/bin-assets.ts";
import { ensureAnimeStudio, withAssetMap } from "../client/anime-studio/index.ts";
import { configAssetName } from "../extraction/source/decode/config-assets.ts";
import { checkpointSnapshot, resolveClientSnapshot } from "../client/snapshot.ts";
import type { SnapshotCheckpoint } from "../client/snapshot.ts";
import { profile } from "../profile.ts";
import { digest, inventory } from "../workflow/hashing.ts";
import { implementationRevision, profileHash, toolIdentity } from "../workflow/identity.ts";
import { writeJson } from "../workflow/json.ts";
import { withLock } from "../workflow/lock.ts";
import {
  assertStageDestination,
  publishManifest,
  stageOutput,
  STAGE_MANIFEST_VERSION,
} from "../workflow/manifest.ts";
import type { Manifest, StageLocation } from "../workflow/manifest.ts";
import { swapDirectory } from "../workflow/swap.ts";
import { configChecksumPaths, selectConfigSource } from "./config-source.ts";
import { validateResourceManifests } from "./resource-audit.ts";
import { ENVIRONMENT_OUTPUT_FILES } from "./files.ts";
import { readVerifiedEnvironment } from "./verify.ts";

export interface EnvironmentStage extends StageLocation {
  snapshotCheckpoint?: SnapshotCheckpoint;
}

export async function init(
  snapshotId?: string,
  { handoff = false } = {},
): Promise<EnvironmentStage> {
  const { snapshot, diagnostics } = resolveClientSnapshot(profile, snapshotId);
  const clientSnapshotId = snapshot.id;
  for (const diagnostic of diagnostics) console.error(`Skipping client snapshot ${diagnostic}`);
  console.error(
    `Verifying client ${profile.gameVersion} snapshot ${clientSnapshotId} (${snapshot.directory})`,
  );
  const animeStudio = await ensureAnimeStudio();
  const tool = toolIdentity();
  const implementation = await implementationRevision();
  const identity = {
    stageManifestVersion: STAGE_MANIFEST_VERSION,
    formatVersion: FORMAT_VERSION,
    clientSnapshotId,
    profileHash,
    tool: animeStudio,
    implementation,
  };
  const id = digest(identity);
  const destination = stageOutput("environment", id, snapshot.directory);
  const { directory } = destination;

  const snapshotCheckpoint = await withLock(`${directory}.lock`, async () => {
    assertStageDestination("environment", destination);
    const existing = await readVerifiedEnvironment(directory, id).catch(() => undefined);
    if (
      existing?.clientSnapshotId === clientSnapshotId &&
      existing.implementation === implementation &&
      existing.profileHash === profileHash
    ) {
      await snapshot.verify();
      console.error(`Reusing verified environment ${id}`);
      return;
    }
    const staging = `${directory}.staging`;
    fs.rmSync(staging, { recursive: true, force: true });
    fs.mkdirSync(staging, { recursive: true });
    try {
      const gameRoot = snapshot.resolvePath(profile.paths.gameRoot);
      const { reports, checksums } = await validateResourceManifests(
        gameRoot,
        profile.manifestId,
        snapshot,
        configChecksumPaths(gameRoot, profile.manifestId),
      );
      const configSource = selectConfigSource(
        gameRoot,
        snapshot.resolvePath(profile.paths.clientIni),
        checksums,
      );
      writeJson(path.join(staging, "config-source.json"), configSource);

      writeJson(path.join(staging, "resource-manifest-audit.json"), {
        passed: true,
        manifests: reports,
      });

      const configBundles = new Set(
        configSource.dataBundles.map((bundle) => `${profile.paths.gameRoot}/${bundle.path}`),
      );
      const { entries, audit } = await withAssetMap(
        {
          input: gameRoot,
          output: staging,
          game: profile.animeGame,
          logFile: path.join(staging, "logs/asset-map.log"),
        },
        (map) =>
          buildAssetIndex(map, {
            binDataNames,
            additionalTextAsset: (asset) =>
              configBundles.has(asset.Source) && configAssetName.test(asset.Name ?? ""),
          }),
      );
      writeJson(path.join(staging, "asset-index.json"), entries);
      writeJson(path.join(staging, "asset-map-audit.json"), audit);

      const snapshotCheckpoint = handoff ? await checkpointSnapshot(snapshot) : undefined;
      if (!snapshotCheckpoint) await snapshot.verify();
      const outputs = await inventory(staging, [...ENVIRONMENT_OUTPUT_FILES]);
      const manifest: Manifest = {
        stageManifestVersion: STAGE_MANIFEST_VERSION,
        kind: "environment",
        id,
        clientSnapshotId,
        status: "verified",
        createdAt: new Date().toISOString(),
        inputs: { id: clientSnapshotId, sha256: clientSnapshotId, files: [...snapshot.files] },
        implementation,
        profileHash,
        tools: {
          animeStudio,
          animeStudioInput: digest(tool),
          animeStudioRevision: tool.revision,
          dotnetSdk: tool.sdk,
          dotnetRuntime: tool.runtime,
          node: process.version,
        },
        outputs,
        result: { passed: true, validation: "passed", failures: [] },
      };
      if ((await implementationRevision()) !== implementation)
        throw new Error("Implementation changed during init; rerun init");
      await publishManifest(staging, manifest);
      swapDirectory(staging, directory);
      return snapshotCheckpoint;
    } catch (error) {
      writeJson(path.join(staging, "failure-report.json"), {
        passed: false,
        error: String(error),
      });
      throw new Error(
        `Initialization failed: ${String(error)}; see ${path.join(staging, "failure-report.json")}`,
        { cause: error },
      );
    }
  });
  return { ...destination, snapshotCheckpoint };
}
