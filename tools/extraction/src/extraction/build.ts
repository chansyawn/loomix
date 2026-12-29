import fs from "node:fs";
import path from "node:path";
import { DATASET_FORMAT_VERSION } from "@loomix/schema/common";
import { cacheRoot, dataRoot } from "../paths.ts";
import {
  resolveStage,
  stageInputs,
  stageOutput,
  STAGE_MANIFEST_VERSION,
  verifyStageInputs,
} from "../workflow/manifest.ts";
import { readVerifiedEnvironment } from "../environment/verify.ts";
import type { EnvironmentStage } from "../environment/build.ts";
import type { StageLocation, StageManifest } from "../workflow/manifest.ts";
import { defaultExportJobs } from "../workflow/concurrency.ts";
import { digest } from "../workflow/hashing.ts";
import { implementationRevision, profileHash, toolIdentity } from "../workflow/identity.ts";
import { extractionId } from "../workflow/extraction-identity.ts";
import type { ExtractionIdentity } from "../workflow/extraction-identity.ts";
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
import { CLIENT_READ_RECORDS_FILE, VIDEOS_FILE } from "./files.ts";
import { assemble } from "./assemble/index.ts";
import { exportOriginals } from "./images/originals.ts";
import { exportVideos, guideMediaFile } from "./videos/export.ts";
import { audit } from "./audit.ts";
import { verifyCandidate } from "./verify.ts";
import { writeAssembly, sealExtraction } from "./bundle.ts";
import type { VerifiedExtraction } from "./bundle.ts";
import { flowerBreedingFile, parseFlowerBreeding } from "./external/flower-breeding.ts";
import { parseSeasonCalendar, seasonCalendarFile } from "./external/season-calendar.ts";
import { parseStarseaMaps, starseaMapsFile } from "./external/starsea-maps.ts";

export interface ExtractionStage extends StageLocation {
  bundle: VerifiedExtraction;
  accepted: boolean;
  snapshotCheckpoint: SnapshotCheckpoint;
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
  let snapshotCheckpoint = await verifySnapshot(snapshot, checkpoint);
  const implementation = await implementationRevision();
  const inputs = await stageInputs(environmentDirectory, environment);
  const admissionsBytes = fs.readFileSync(
    new URL("./source/catalog/supplemental-admissions.json", import.meta.url),
  );
  const admissions = parseAdmissions(admissionsBytes);
  const flowerBytes = fs.readFileSync(
    new URL("../../data/external/flower-breeding.json", import.meta.url),
  );
  const flowerBreeding = parseFlowerBreeding(flowerBytes);
  const mapBytes = fs.readFileSync(new URL(`../../data/${starseaMapsFile}`, import.meta.url));
  const maps = parseStarseaMaps(mapBytes);
  const seasonBytes = fs.readFileSync(new URL(`../../data/${seasonCalendarFile}`, import.meta.url));
  const calendar = parseSeasonCalendar(seasonBytes);
  const mediaBytes = fs.readFileSync(new URL(`../../data/${guideMediaFile}`, import.meta.url));
  const identityInputs: ExtractionIdentity = {
    stageManifestVersion: STAGE_MANIFEST_VERSION,
    formatVersion: DATASET_FORMAT_VERSION,
    environmentId,
    inputs: inputs.sha256,
    profileHash,
    implementation,
    tool,
    admissions: admissions.sha256,
    external: [
      { path: `source/${flowerBreedingFile}`, sha256: flowerBreeding.sha256 },
      { path: `source/${starseaMapsFile}`, sha256: maps.sha256 },
      { path: `source/${seasonCalendarFile}`, sha256: calendar.sha256 },
      { path: `source/${guideMediaFile}`, sha256: digest(mediaBytes) },
    ],
  };
  const id = extractionId(identityInputs);
  const destination = stageOutput("extraction", id, environmentDirectory);
  const metadata: Omit<StageManifest<"extraction">, "createdAt" | "outputs"> = {
    stageManifestVersion: STAGE_MANIFEST_VERSION,
    kind: "extraction",
    id,
    status: "verified",
    inputs,
    identityInputs,
    implementation,
    profileHash,
    tools: environment.tools,
    result: { passed: true, validation: "passed", failures: [] },
  };
  const sealed = await sealExtraction(
    destination,
    async (staging) => {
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
      const flowerFile = path.join(source, flowerBreedingFile);
      fs.mkdirSync(path.dirname(flowerFile), { recursive: true });
      fs.writeFileSync(flowerFile, flowerBytes);
      fs.writeFileSync(path.join(source, starseaMapsFile), mapBytes);
      fs.writeFileSync(path.join(source, seasonCalendarFile), seasonBytes);
      fs.writeFileSync(path.join(source, guideMediaFile), mediaBytes);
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
      const videos = exportVideos({
        videos: clientReadRecords.lifeGuide.videos,
        sourceHash: (source) => files.get(source),
        originals: path.join(dataRoot(), "media", "life-guide"),
        work: staging,
      });
      writeJson(path.join(staging, VIDEOS_FILE), videos);
      writeAssembly(staging, assemble(clientReadRecords, originals, flowerBreeding, videos));
      snapshotCheckpoint = await checkpointSnapshot(snapshot, () =>
        audit(staging, snapshot, source, clientReadRecords.imageObjects, videos),
      );
      return metadata;
    },
    async (candidate) => {
      verifyCandidate(candidate);
      snapshotCheckpoint = await verifySnapshot(snapshot, snapshotCheckpoint);
      if (
        (await ensureAnimeStudio()) !== tool ||
        (await implementationRevision()) !== implementation
      )
        throw new Error("Tool or implementation changed during extraction");
      await verifyStageInputs(
        metadata,
        environmentDirectory,
        await readVerifiedEnvironment(environmentDirectory, environmentId),
      );
    },
  );
  await verifyStageInputs(sealed.bundle.manifest, environmentDirectory, environment);
  return { ...destination, ...sealed, snapshotCheckpoint };
}
