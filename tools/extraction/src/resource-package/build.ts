import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { FORMAT_VERSION } from "@loomix/schema/common";
import { cacheRoot } from "../paths.ts";
import {
  assertStageDestination,
  publishManifest,
  readManifest,
  resolveStage,
  STAGE_MANIFEST_VERSION,
  stageInputs,
  stageOutput,
  verifyStageInputs,
} from "../workflow/manifest.ts";
import type { StageLocation, StageManifest } from "../workflow/manifest.ts";
import { digest, inventory } from "../workflow/hashing.ts";
import { implementationRevision, profileHash } from "../workflow/identity.ts";
import { writeJson } from "../workflow/json.ts";
import { withLock } from "../workflow/lock.ts";
import { readVerifiedExtraction, verifyUnchangedExtraction } from "../extraction/bundle.ts";
import type { VerifiedExtraction } from "../extraction/bundle.ts";
import type { ExtractionStage } from "../extraction/build.ts";
import { installLocalResources } from "./install.ts";
import { renderImages } from "./images.ts";
import {
  assertPackageFileSet,
  validatePackageWebsite,
  verifySealedResourcePackage,
} from "./verify.ts";
import { IMAGE_PROCESSING_REPORT_FILE, VALIDATION_FILE } from "./files.ts";

export async function buildResourcePackage(extractionReference: string): Promise<StageLocation> {
  return (await packageExtraction(extractionReference)).destination;
}

export async function buildAndInstallResourcePackage(
  stage: ExtractionStage,
): Promise<StageLocation> {
  const { destination, freshlyVerified } = await packageExtraction(stage.id, stage.freshlyVerified);
  const verification =
    freshlyVerified && stage.freshlyVerified
      ? {
          package: freshlyVerified,
          extraction: stage.freshlyVerified.manifest,
          snapshotCheckpoint: stage.snapshotCheckpoint,
        }
      : undefined;
  return installLocalResources(destination.id, verification);
}

async function packageExtraction(extractionReference: string, fresh?: VerifiedExtraction) {
  const { directory: extractionDirectory, id: extractionId } = resolveStage(
    "extraction",
    extractionReference,
  );
  if (fresh) {
    if (fresh.directory !== extractionDirectory || fresh.manifest.id !== extractionId)
      throw new Error("Fresh extraction identity mismatch");
    await verifyUnchangedExtraction(extractionDirectory, fresh.manifest);
  }
  const extraction = fresh ?? (await readVerifiedExtraction(extractionDirectory, extractionId));
  if (extraction.manifest.profileHash !== profileHash)
    throw new Error("Extraction profile differs from the current profile; extract again");
  const implementation = await implementationRevision();
  const inputs = await stageInputs(extractionDirectory, extraction.manifest);
  const resourcePackageId = digest({
    stageManifestVersion: STAGE_MANIFEST_VERSION,
    formatVersion: FORMAT_VERSION,
    extractionId,
    inputs: inputs.sha256,
    implementation,
    profileHash,
  });
  const destination = stageOutput("resource-package", resourcePackageId, extractionDirectory);
  const { directory } = destination;
  const freshlyVerified = await withLock(`${directory}.lock`, async () => {
    assertStageDestination("resource-package", destination);
    if (fs.existsSync(directory)) {
      try {
        await verifySealedResourcePackage(
          directory,
          await readManifest(directory, "resource-package", resourcePackageId),
          extraction,
        );
        console.error(`Reusing verified resource package ${resourcePackageId}`);
        return;
      } catch {
        fs.renameSync(directory, `${directory}.corrupt-${crypto.randomUUID()}`);
      }
    }
    const staging = fs.mkdtempSync(`${directory}.staging-`);
    try {
      await renderImages(staging, extraction);
      const { validation, files, websiteFiles } = await validatePackageWebsite(
        staging,
        extraction.dataset,
      );
      writeJson(path.join(staging, VALIDATION_FILE), validation);
      assertPackageFileSet(staging, files);
      const reports = await inventory(staging, [IMAGE_PROCESSING_REPORT_FILE, VALIDATION_FILE]);
      const manifest: StageManifest<"resource-package"> = {
        stageManifestVersion: STAGE_MANIFEST_VERSION,
        kind: "resource-package",
        id: resourcePackageId,
        status: "verified",
        createdAt: new Date().toISOString(),
        inputs,
        implementation,
        profileHash,
        tools: extraction.manifest.tools,
        outputs: [...websiteFiles, ...reports].sort((left, right) =>
          left.path < right.path ? -1 : left.path > right.path ? 1 : 0,
        ),
        result: { passed: true, validation: "passed", failures: [] },
      };
      await verifyUnchangedExtraction(extractionDirectory, extraction.manifest);
      await verifyStageInputs(manifest, extractionDirectory, extraction.manifest);
      if ((await implementationRevision()) !== implementation)
        throw new Error("Implementation changed during resource packaging; rerun package");
      await publishManifest(staging, manifest);
      fs.renameSync(staging, directory);
      return manifest;
    } catch (error) {
      const failures = path.join(cacheRoot(), "failures");
      fs.mkdirSync(failures, { recursive: true });
      const diagnostic = path.join(failures, path.basename(staging));
      const report = path.join(staging, "failure-report.json");
      writeJson(report, { passed: false, extractionId, resourcePackageId, error: String(error) });
      fs.renameSync(staging, diagnostic);
      throw new Error(
        `Resource packaging failed; see ${path.join(diagnostic, path.basename(report))}`,
        {
          cause: error,
        },
      );
    } finally {
      fs.rmSync(staging, { recursive: true, force: true });
    }
  });
  return { destination, freshlyVerified };
}
