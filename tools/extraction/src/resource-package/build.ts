import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  WEBSITE_RESOURCE_FORMAT_VERSION,
  translatedWebsiteLocales,
} from "@loomix/schema/website-resources";
import { resourcePackageRevision } from "./identity.ts";
import { DATASET_FILE } from "../extraction/files.ts";
import { cacheRoot, repoRoot } from "../paths.ts";
import {
  assertStageDestination,
  publishManifest,
  readManifestHeader,
  resolveStage,
  STAGE_MANIFEST_VERSION,
  stageInputs,
  stageOutput,
  verifyStageInputs,
} from "../workflow/manifest.ts";
import type { StageLocation, StageManifest } from "../workflow/manifest.ts";
import { digest, inventory } from "../workflow/hashing.ts";
import { profileHash } from "../workflow/identity.ts";
import { runProcess } from "../workflow/process.ts";
import { writeJson } from "../workflow/json.ts";
import { withLock } from "../workflow/lock.ts";
import { readVerifiedExtraction, verifyUnchangedExtraction } from "../extraction/bundle.ts";
import type { VerifiedExtraction } from "../extraction/bundle.ts";
import type { ExtractionStage } from "../extraction/build.ts";
import { installLocalResources } from "./install.ts";
import { readProjector } from "./localization/project.ts";
import { syncClientMessages } from "./localization/messages.ts";
import { renderImages } from "./images.ts";
import { renderVideos, videoEncoderIdentity } from "./videos.ts";
import {
  assertPackageFileSet,
  validatePackageWebsite,
  verifySealedResourcePackage,
} from "./verify.ts";
import {
  IMAGE_PROCESSING_REPORT_FILE,
  VALIDATION_FILE,
  WEBSITE_RESOURCE_DIRECTORY,
} from "./files.ts";

export async function buildResourcePackage(
  extractionReference: string | ExtractionStage,
): Promise<StageLocation> {
  if (typeof extractionReference !== "string")
    return (await packageExtraction(extractionReference.bundle, "write")).destination;
  const { directory, id } = resolveStage("extraction", extractionReference);
  return (await packageExtraction(await readVerifiedExtraction(directory, id), "check"))
    .destination;
}

export async function buildAndInstallResourcePackage(
  stage: ExtractionStage,
): Promise<StageLocation> {
  const { destination, manifest } = await packageExtraction(stage.bundle, "write");
  return installLocalResources(destination.id, { package: manifest, extraction: stage });
}

async function packageExtraction(extraction: VerifiedExtraction, messages: "write" | "check") {
  const extractionDirectory = extraction.directory;
  const extractionId = extraction.manifest.id;
  if (extraction.manifest.profileHash !== profileHash)
    throw new Error("Extraction profile differs from the current profile; extract again");
  syncClientMessages(extractionDirectory, messages === "write");
  const implementation = await resourcePackageRevision();
  const inputs = await stageInputs(extractionDirectory, extraction.manifest);
  const encoder = extraction.videos.length ? await videoEncoderIdentity() : null;
  const resourcePackageId = digest({
    stageManifestVersion: STAGE_MANIFEST_VERSION,
    formatVersion: WEBSITE_RESOURCE_FORMAT_VERSION,
    extractionId,
    inputs: inputs.sha256,
    implementation,
    encoder,
    profileHash,
  });
  const destination = stageOutput("resource-package", resourcePackageId, extractionDirectory);
  const { directory } = destination;
  const manifest = await withLock(`${directory}.lock`, async () => {
    assertStageDestination("resource-package", destination);
    if (fs.existsSync(directory)) {
      await verifyUnchangedExtraction(extractionDirectory, extraction.manifest);
      try {
        const manifest = readManifestHeader(directory, "resource-package", resourcePackageId);
        await verifySealedResourcePackage(directory, manifest, extraction);
        console.error(`Reusing verified resource package ${resourcePackageId}`);
        return manifest;
      } catch {
        fs.renameSync(directory, `${directory}.corrupt-${crypto.randomUUID()}`);
      }
    }
    const staging = fs.mkdtempSync(`${directory}.staging-`);
    try {
      const posters = await renderVideos(staging, extraction, encoder);
      await renderImages(staging, extraction, posters);
      const projector = readProjector(extractionDirectory, extraction.dataset);
      const translations = path.join(staging, "translations");
      fs.mkdirSync(translations);
      const base = path.join(translations, DATASET_FILE);
      writeJson(base, {
        ...extraction.dataset,
        gameplayTags: projector.tags.byLocale.get("zh-CN")!,
      });
      for (const locale of translatedWebsiteLocales)
        writeJson(path.join(translations, `${locale}.json`), {
          dataset: projector.project(locale).dataset,
        });
      await runProcess(process.execPath, [
        path.join(repoRoot, "apps/website/scripts/generate-resource-views.ts"),
        path.join(staging, WEBSITE_RESOURCE_DIRECTORY),
        base,
        translations,
      ]);
      fs.rmSync(translations, { recursive: true });

      const { validation, files, websiteFiles } = await validatePackageWebsite(
        staging,
        extraction.dataset,
        projector,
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
        tools: { ...extraction.manifest.tools, ...encoder },
        outputs: [...websiteFiles, ...reports].sort((left, right) =>
          left.path < right.path ? -1 : left.path > right.path ? 1 : 0,
        ),
        result: { passed: true, validation: "passed", failures: [] },
      };
      await verifyUnchangedExtraction(extractionDirectory, extraction.manifest);
      await verifyStageInputs(manifest, extractionDirectory, extraction.manifest);
      if ((await resourcePackageRevision()) !== implementation)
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
  return { destination, manifest };
}
