import fs from "node:fs";
import { clientIconRecordsSchema } from "./client-icons/model.ts";
import { neighborImageRecordsSchema } from "./neighbor-images/model.ts";
import crypto from "node:crypto";
import { withLock } from "../workflow/lock.ts";
import assert from "node:assert/strict";
import path from "node:path";
import { ContextSchema } from "@loomix/schema/common";
import { parseDataset } from "@loomix/schema/dataset";
import { FieldProvenanceReportSchema } from "./evidence/domain-schema.ts";
import type { ClientReadRecords } from "./model.ts";
import { acquisitionHintsSchema } from "./source/catalog/acquisition-hints.ts";
import { randomPoolRecordsSchema } from "./source/random-pools/model.ts";
import { dyeingDiagnosticsSchema } from "./source/hair-dyeing/read.ts";
import {
  CLIENT_READ_RECORDS_FILE,
  DATASET_FILE,
  FIELD_PROVENANCE_FILE,
  NEIGHBOR_IMAGES_FILE,
  VIDEOS_FILE,
} from "./files.ts";
import { guideVideoSchema } from "./videos/model.ts";
import { guideMediaFile, readVideos, verifyVideoManifest } from "./videos/export.ts";
import {
  originalImageSchema,
  imageNeedSchema,
  imageObjectSchema,
  uniqueObjects,
} from "./images/model.ts";
import { readJson, writeJson } from "../workflow/json.ts";
import { filesWithin, inventory } from "../workflow/hashing.ts";
import { cacheRoot } from "../paths.ts";
import {
  assertStageDestination,
  readManifest,
  publishManifest,
  stageManifestFile,
} from "../workflow/manifest.ts";
import type { StageLocation, StageManifest } from "../workflow/manifest.ts";
import type { Assembly } from "./assemble/index.ts";
import { assemble } from "./assemble/index.ts";
import { flowerBreedingFile, parseFlowerBreeding } from "./external/flower-breeding.ts";
import { seasonCalendarFile, readSeasonCalendar } from "./external/season-calendar.ts";
import { starseaMapsFile } from "./external/starsea-maps.ts";
import {
  admissionsFile,
  appearanceInvestigationSchema,
  recordEvidenceSchema,
} from "./source/catalog/admissions.ts";

const validationFile = "validation.json";

export function writeAssembly(directory: string, assembly: Assembly): void {
  writeJson(path.join(directory, "client-icons.json"), assembly.clientIcons);
  writeJson(path.join(directory, NEIGHBOR_IMAGES_FILE), assembly.neighborImages);
  writeJson(path.join(directory, DATASET_FILE), assembly.dataset);
  writeJson(path.join(directory, FIELD_PROVENANCE_FILE), assembly.fieldProvenance);
  writeJson(path.join(directory, "image-bindings.json"), assembly.imageBindings);
  writeJson(path.join(directory, "image-jobs.json"), assembly.imageJobs);
}

export function readCandidate(directory: string) {
  const clientReadRecords = readJson<ClientReadRecords>(
    path.join(directory, CLIENT_READ_RECORDS_FILE),
  );
  if (!ContextSchema.safeParse(clientReadRecords.context).success)
    throw new Error("封存的提取结果与当前契约不符，请重新提取。");
  if (!clientReadRecords.randomPools) throw new Error("封存结果缺少随机池记录，请重新提取。");
  randomPoolRecordsSchema.parse(clientReadRecords.randomPools);
  if (!clientReadRecords.clientIcons || !fs.existsSync(path.join(directory, "client-icons.json")))
    throw new Error("封存结果缺少客户端图标索引，请重新提取。");
  clientReadRecords.clientIcons = clientIconRecordsSchema.parse(clientReadRecords.clientIcons);
  if (
    !clientReadRecords.neighborImages ||
    !fs.existsSync(path.join(directory, NEIGHBOR_IMAGES_FILE))
  )
    throw new Error("封存结果缺少友邻图像索引，请重新提取。");
  clientReadRecords.neighborImages = neighborImageRecordsSchema.parse(
    clientReadRecords.neighborImages,
  );
  if (!clientReadRecords.vignettes) throw new Error("Missing vignette client read records");
  if (!Array.isArray(clientReadRecords.lifeGuide?.videos))
    throw new Error("封存结果缺少生活指南视频记录，请重新提取。");
  clientReadRecords.lifeGuide.videos = guideVideoSchema
    .array()
    .parse(clientReadRecords.lifeGuide.videos);
  if (!fs.existsSync(path.join(directory, VIDEOS_FILE)))
    throw new Error("封存结果缺少生活指南视频清单，请重新提取。");
  const videos = readVideos(directory);
  verifyVideoManifest(directory, clientReadRecords.lifeGuide.videos, videos);
  if (!clientReadRecords.hairDyeing) throw new Error("Missing hair dyeing client read records");
  dyeingDiagnosticsSchema.parse(clientReadRecords.hairDyeing.diagnostics);
  acquisitionHintsSchema.parse(clientReadRecords.diagnostics?.investigation?.acquisitionHints);
  recordEvidenceSchema.array().parse(clientReadRecords.diagnostics?.admissions);
  appearanceInvestigationSchema
    .array()
    .parse(clientReadRecords.diagnostics?.investigation?.appearances);
  clientReadRecords.imageNeeds = imageNeedSchema.array().parse(clientReadRecords.imageNeeds);
  clientReadRecords.imageObjects = imageObjectSchema.array().parse(clientReadRecords.imageObjects);
  uniqueObjects(clientReadRecords.imageObjects);
  const originals = originalImageSchema
    .array()
    .parse(readJson(path.join(directory, "originals.json")));
  const flowerBreeding = parseFlowerBreeding(
    fs.readFileSync(path.join(directory, "source", flowerBreedingFile)),
  );
  const calendar = readSeasonCalendar(path.join(directory, "source"));
  const rebuilt = assemble(clientReadRecords, originals, flowerBreeding, videos);
  assert.deepEqual(
    readJson(path.join(directory, NEIGHBOR_IMAGES_FILE)),
    rebuilt.neighborImages,
    "Neighbor image index matches frozen records",
  );
  assert.deepEqual(
    readJson(path.join(directory, "client-icons.json")),
    rebuilt.clientIcons,
    "Client icon index matches frozen records",
  );
  const dataset = parseDataset(readJson(path.join(directory, DATASET_FILE)));
  const fieldProvenance = FieldProvenanceReportSchema.parse(
    readJson(path.join(directory, FIELD_PROVENANCE_FILE)),
  );
  assert.deepEqual(dataset, rebuilt.dataset, "Dataset matches frozen inputs");
  assert.deepEqual(
    fieldProvenance,
    rebuilt.fieldProvenance,
    "Field provenance matches frozen inputs",
  );
  assert.deepEqual(
    readJson(path.join(directory, "image-bindings.json")),
    rebuilt.imageBindings,
    "Image bindings match client read records and originals",
  );
  assert.deepEqual(
    readJson(path.join(directory, "image-jobs.json")),
    rebuilt.imageJobs,
    "Image jobs cover the exact reference graph",
  );
  return { directory, clientReadRecords, originals, videos, flowerBreeding, calendar, ...rebuilt };
}

export async function readVerifiedExtraction(directory: string, expectedId?: string) {
  const manifest = await readManifest(directory, "extraction", expectedId);
  assertExtractionFileSet(directory, manifest);
  const candidate = readCandidate(directory);
  verifySealedContents(directory, manifest, candidate);
  return { manifest, ...candidate };
}

export async function verifyUnchangedExtraction(
  directory: string,
  expected: StageManifest<"extraction">,
): Promise<void> {
  const manifest = await readManifest(directory, "extraction", expected.id);
  assert.deepEqual(manifest, expected, "Sealed extraction manifest changed");
  assertExtractionFileSet(directory, manifest);
}

function assertExtractionFileSet(directory: string, manifest: StageManifest<"extraction">): void {
  assert.deepEqual(
    filesWithin(directory)
      .filter((file) => file !== stageManifestFile("extraction"))
      .sort(),
    manifest.outputs.map((file) => file.path).sort(),
    "Sealed extraction file set",
  );
}

function verifySealedContents(
  directory: string,
  manifest: StageManifest<"extraction">,
  bundle: ReturnType<typeof readCandidate>,
): void {
  const { admissions, external } = manifest.identityInputs;
  const hashes = new Map(manifest.outputs.map((file) => [file.path, file.sha256]));
  const flowerPath = `source/${flowerBreedingFile}`;
  assert.equal(hashes.get(`source/${admissionsFile}`), admissions, "Frozen admissions identity");
  assert.deepEqual(
    external,
    [
      flowerPath,
      `source/${starseaMapsFile}`,
      `source/${seasonCalendarFile}`,
      `source/${guideMediaFile}`,
    ].map((path) => ({
      path,
      sha256: hashes.get(path),
    })),
    "Frozen external input identity",
  );
  assert.equal(
    bundle.flowerBreeding.sha256,
    hashes.get(flowerPath),
    "Frozen external input changed during acceptance",
  );
  assert.equal(
    bundle.calendar.sha256,
    hashes.get(`source/${seasonCalendarFile}`),
    "Frozen calendar identity",
  );
  assert.equal(bundle.dataset.context.datasetId, manifest.id, "Sealed dataset identity");
  const validation = readJson<{ passed: boolean; datasetId: string }>(
    path.join(directory, validationFile),
  );
  assert.equal(validation.passed, true, "Sealed acceptance result");
  assert.equal(validation.datasetId, manifest.id, "Sealed acceptance dataset identity");
}
export type VerifiedExtraction = Awaited<ReturnType<typeof readVerifiedExtraction>>;

export async function sealExtraction(
  destination: StageLocation,
  build: (staging: string) => Promise<Omit<StageManifest<"extraction">, "createdAt" | "outputs">>,
  accept: (bundle: ReturnType<typeof readCandidate>) => void | Promise<void>,
): Promise<{ bundle: VerifiedExtraction; accepted: boolean }> {
  const { directory, id } = destination;
  return withLock(`${directory}.lock`, async () => {
    assertStageDestination("extraction", destination);
    if (fs.existsSync(directory)) {
      try {
        return { bundle: await readVerifiedExtraction(directory, id), accepted: false };
      } catch {
        fs.renameSync(directory, `${directory}.corrupt-${crypto.randomUUID()}`);
      }
    }
    fs.mkdirSync(path.dirname(directory), { recursive: true });
    const staging = fs.mkdtempSync(`${directory}.staging-`);
    try {
      const metadata = await build(staging);
      if (metadata.id !== id) throw new Error("Extraction seal identity mismatch");
      // 封存时复核验收前的摘要，确保清单绑定本次验收所读的文件。
      const outputs = await inventory(staging);
      const candidate = readCandidate(staging);
      await accept(candidate);
      writeJson(path.join(staging, validationFile), {
        passed: true,
        independentSources: true,
        reproducible: true,
        datasetId: id,
      });
      outputs.push(...(await inventory(staging, [validationFile])));
      outputs.sort((left, right) => (left.path < right.path ? -1 : left.path > right.path ? 1 : 0));
      const manifest = { ...metadata, createdAt: new Date().toISOString(), outputs };
      assertExtractionFileSet(staging, manifest);
      verifySealedContents(staging, manifest, candidate);
      await publishManifest(staging, manifest);
      fs.renameSync(staging, directory);
      return { bundle: { ...candidate, directory, manifest }, accepted: true };
    } catch (error) {
      const failures = path.join(cacheRoot(), "failures");
      fs.mkdirSync(failures, { recursive: true });
      fs.renameSync(staging, path.join(failures, path.basename(staging)));
      throw error;
    } finally {
      fs.rmSync(staging, { recursive: true, force: true });
    }
  });
}
