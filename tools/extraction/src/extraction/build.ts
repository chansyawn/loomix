import fs from "node:fs";
import path from "node:path";
import { FORMAT_VERSION } from "@loomix/schema/common";
import { cacheRoot } from "../paths.ts";
import {
  resolveStage,
  stageInputs,
  stageOutput,
  STAGE_MANIFEST_VERSION,
  verifyStageInputs,
} from "../workflow/manifest.ts";
import { readVerifiedEnvironment } from "../environment/verify.ts";
import type { EnvironmentStage } from "../environment/build.ts";
import type { Manifest, StageLocation } from "../workflow/manifest.ts";
import { defaultExportJobs } from "../workflow/concurrency.ts";
import { digest, inventory } from "../workflow/hashing.ts";
import { implementationRevision, profileHash, toolIdentity } from "../workflow/identity.ts";
import { extractionId } from "../workflow/extraction-identity.ts";
import type { ExtractionIdentity } from "../workflow/extraction-identity.ts";
import { catalogSource } from "../profile.ts";
import { ensureAnimeStudio } from "../client/anime-studio/index.ts";
import { checkpointSnapshot, openClientSnapshot, verifySnapshot } from "../client/snapshot.ts";
import type { SnapshotCheckpoint } from "../client/snapshot.ts";
import { readJson, writeJson } from "../workflow/json.ts";
import type { IndexedAsset } from "./types.ts";
import { prepareSource } from "./source/decode.ts";
import { cachedDirectory, copyCachedDirectory } from "./cache.ts";
import { neighborAllowlist } from "./source/neighbors/allowlist.ts";
import { admissionsFile, parseAdmissions } from "./source/catalog/admissions.ts";
import { readClientRecords } from "./source/read-client-records.ts";
import { CLIENT_READ_RECORDS_FILE } from "./files.ts";
import { assemble } from "./assemble/index.ts";
import { exportOriginals } from "./images/originals.ts";
import { audit } from "./audit.ts";
import { verifyCandidate } from "./verify.ts";
import { readCandidate, writeAssembly, sealExtraction } from "./bundle.ts";
import type { VerifiedExtraction } from "./bundle.ts";
import { parseVignetteHints } from "./source/vignettes/hints.ts";
import { vignetteHintsFile } from "./source/vignettes/profile.ts";
import {
  flowerHybridizationFile,
  parseFlowerHybridization,
} from "./external/flower-hybridization.ts";

export interface ExtractionStage extends StageLocation {
  freshlyVerified?: VerifiedExtraction;
  snapshotCheckpoint?: SnapshotCheckpoint;
}

export async function extract(
  environmentReference: string | EnvironmentStage,
  jobs = defaultExportJobs,
): Promise<ExtractionStage> {
  const checkpoint =
    typeof environmentReference === "string" ? undefined : environmentReference.snapshotCheckpoint;
  const { directory: environmentDirectory, id: environmentId } = resolveStage(
    "environment",
    typeof environmentReference === "string" ? environmentReference : environmentReference.id,
  );
  const environment = await readVerifiedEnvironment(environmentDirectory, environmentId);
  if (
    environment.profileHash !== profileHash ||
    environment.tools.animeStudioInput !== digest(toolIdentity())
  )
    throw new Error("Environment profile/tool changed; run init");
  const tool = await ensureAnimeStudio();
  if (environment.tools.animeStudio !== tool)
    throw new Error("Initialized tool bytes changed; run init again");
  const snapshot = openClientSnapshot(environment.clientSnapshotId);
  await verifySnapshot(snapshot, checkpoint);
  const implementation = await implementationRevision();
  const inputs = await stageInputs(environmentDirectory, environment);
  const admissionsBytes = fs.readFileSync(
    new URL("./source/catalog/supplemental-admissions.json", import.meta.url),
  );
  const admissions = parseAdmissions(admissionsBytes);
  const vignetteBytes = fs.readFileSync(new URL("./source/vignettes/hints.json", import.meta.url));
  const vignetteHints = parseVignetteHints(vignetteBytes);
  const flowerBytes = fs.readFileSync(
    new URL("../../data/external/flower-hybridization.json", import.meta.url),
  );
  const flowerHybridization = parseFlowerHybridization(flowerBytes, catalogSource);
  const identityInputs: ExtractionIdentity = {
    stageManifestVersion: STAGE_MANIFEST_VERSION,
    formatVersion: FORMAT_VERSION,
    environmentId,
    inputs: inputs.sha256,
    profileHash,
    implementation,
    tool,
    admissions: admissions.sha256,
    vignetteHints: vignetteHints.sha256,
    external: [{ path: `source/${flowerHybridizationFile}`, sha256: flowerHybridization.sha256 }],
  };
  const id = extractionId(identityInputs);
  const destination = stageOutput("extraction", id, environmentDirectory);
  let snapshotCheckpoint: SnapshotCheckpoint | undefined;
  const { manifest, fresh } = await sealExtraction(destination, async (staging) => {
    try {
      const decoded = await cachedDirectory(
        path.join(cacheRoot(), "decode"),
        {
          inputs,
          clientSnapshotId: snapshot.id,
          profileHash,
          implementation,
          tool,
        },
        async (work) => {
          await prepareSource({
            work,
            environment: environmentDirectory,
            resolvePath: snapshot.resolvePath,
            jobs,
          });
          fs.rmSync(path.join(work, "logs"), { recursive: true, force: true });
        },
      );
      const source = path.join(staging, "source");
      copyCachedDirectory(decoded, source);
      fs.writeFileSync(path.join(source, admissionsFile), admissionsBytes);
      fs.writeFileSync(path.join(source, vignetteHintsFile), vignetteBytes);
      const flowerFile = path.join(source, flowerHybridizationFile);
      fs.mkdirSync(path.dirname(flowerFile), { recursive: true });
      fs.writeFileSync(flowerFile, flowerBytes);
      fs.copyFileSync(
        new URL("./source/neighbors/additional-images.json", import.meta.url),
        path.join(source, "additional-images.json"),
      );
      writeJson(path.join(source, "neighbor-allowlist.json"), neighborAllowlist);
      writeJson(path.join(source, "client-files.json"), snapshot.files);
      const assetIndex = readJson<IndexedAsset[]>(path.join(source, "prepared/asset-index.json"));
      const files = new Map(snapshot.files.map((file) => [file.path, file.sha256]));
      const packages = [...new Set(assetIndex.map((asset) => asset.Source))]
        .sort()
        .map((source) => {
          const sha256 = files.get(source);
          if (!sha256) throw new Error(`Missing frozen package ${source}`);
          return { source, sha256 };
        });
      writeJson(path.join(source, "packages.json"), packages);
      const clientReadRecords = readClientRecords(source, id);
      writeJson(path.join(staging, CLIENT_READ_RECORDS_FILE), clientReadRecords);
      const originals = await exportOriginals({
        objects: clientReadRecords.imageObjects,
        index: assetIndex,
        cache: path.join(cacheRoot(), "originals"),
        work: staging,
        resolvePath: snapshot.resolvePath,
        tool,
        implementation,
        jobs,
      });
      writeJson(path.join(staging, "originals.json"), originals);
      writeAssembly(staging, assemble(clientReadRecords, originals, flowerHybridization));
      const auditSources = () => audit(staging, snapshot, source, clientReadRecords.imageObjects);
      const auditedSnapshot = await checkpointSnapshot(snapshot, auditSources);
      // 封存时复核这些摘要，确保磁盘字节仍与此次业务验收的输入一致。
      const outputs = await inventory(staging);
      const candidate = readCandidate(staging);
      verifyCandidate(candidate);
      const validationFile = "validation.json";
      writeJson(path.join(staging, validationFile), {
        passed: true,
        independentSources: true,
        reproducible: true,
        datasetId: id,
      });
      outputs.push(...(await inventory(staging, [validationFile])));
      outputs.sort((left, right) => (left.path < right.path ? -1 : left.path > right.path ? 1 : 0));
      await verifySnapshot(snapshot, auditedSnapshot);
      if (checkpoint) snapshotCheckpoint = auditedSnapshot;
      if (
        (await ensureAnimeStudio()) !== tool ||
        (await implementationRevision()) !== implementation
      )
        throw new Error("Tool or implementation changed during extraction");
      const manifest: Manifest = {
        stageManifestVersion: STAGE_MANIFEST_VERSION,
        kind: "extraction",
        id,
        status: "verified",
        createdAt: new Date().toISOString(),
        inputs,
        identityInputs,
        implementation,
        profileHash,
        tools: environment.tools,
        outputs,
        result: { passed: true, validation: "passed", failures: [] },
      };
      await verifyStageInputs(
        manifest,
        environmentDirectory,
        await readVerifiedEnvironment(environmentDirectory, environmentId),
      );
      return { manifest, candidate };
    } catch (error) {
      const failures = path.join(cacheRoot(), "failures");
      fs.mkdirSync(failures, { recursive: true });
      fs.renameSync(staging, path.join(failures, path.basename(staging)));
      throw error;
    }
  });
  await verifyStageInputs(manifest, environmentDirectory, environment);
  return fresh ? { ...destination, freshlyVerified: fresh, snapshotCheckpoint } : destination;
}
