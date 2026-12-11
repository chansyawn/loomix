import { datasetFile, translatedWebsiteLocales } from "@loomix/schema/website-resources";
import assert from "node:assert/strict";
import path from "node:path";
import { z } from "zod";
import { DatasetSchema, type Dataset } from "@loomix/schema/dataset";
import { validateWebsiteResources } from "@loomix/resources/website-resources";
import type { VerifiedExtraction } from "../extraction/bundle.ts";
import { filesWithin } from "../workflow/hashing.ts";
import { readJson } from "../workflow/json.ts";
import { stageManifestFile, verifyFiles, verifyStageInputs } from "../workflow/manifest.ts";
import type { StageManifest } from "../workflow/manifest.ts";
import {
  IMAGE_PROCESSING_REPORT_FILE,
  VALIDATION_FILE,
  WEBSITE_RESOURCE_DIRECTORY,
} from "./files.ts";

const gameplayTagDocument = z.object({ gameplayTags: DatasetSchema.shape.gameplayTags });

export async function validatePackageWebsite(directory: string, dataset: Dataset) {
  const content = await validateWebsiteResources(path.join(directory, WEBSITE_RESOURCE_DIRECTORY));
  if (!translatedWebsiteLocales.every((locale) => content.manifest.languages[locale]))
    throw new Error("资源包必须包含四种语言");
  const { conceptIcons } = dataset;
  if (conceptIcons) assert.deepEqual(content.imageIndex.conceptIcons, conceptIcons);
  assert.deepEqual(
    content.dataset,
    dataset,
    "Website resources must preserve the sealed game dataset",
  );
  const websiteFiles = [
    ...content.documents.map(({ key, bytes, sha256 }) => ({
      path: `${WEBSITE_RESOURCE_DIRECTORY}/${key}`,
      sha256,
      bytes: bytes.length,
    })),
    ...content.imageFiles.map(({ key, size, sha256 }) => ({
      path: `${WEBSITE_RESOURCE_DIRECTORY}/${key}`,
      sha256,
      bytes: size,
    })),
  ];
  const missingGameplayTagTranslations = Object.fromEntries(
    [content.manifest.locale, ...translatedWebsiteLocales].map((locale) => {
      const document = content.documents.find(({ key }) => key === datasetFile(locale))!;
      const { gameplayTags } = gameplayTagDocument.parse(
        JSON.parse(document.bytes.toString("utf8")),
      );
      return [
        locale,
        gameplayTags.tags.filter(({ displayName }) => !displayName?.trim()).map(({ id }) => id),
      ];
    }),
  );
  return {
    validation: {
      passed: true,
      datasetId: dataset.context.datasetId,
      items: dataset.catalog.items.length,
      imageFileCount: content.imageFiles.length,
      missingGameplayTagTranslations,
    },
    websiteFiles,
    files: [
      ...websiteFiles.map((file) => file.path),
      IMAGE_PROCESSING_REPORT_FILE,
      VALIDATION_FILE,
    ].sort(),
  };
}

export function assertPackageFileSet(directory: string, expected: string[]): void {
  assert.deepEqual(
    filesWithin(directory)
      .filter((file) => file !== stageManifestFile("resource-package"))
      .sort(),
    expected,
    "Sealed resource package file set",
  );
}

export async function verifyPackageReports(
  directory: string,
  manifest: StageManifest<"resource-package">,
): Promise<void> {
  await verifyFiles(
    directory,
    manifest.outputs.filter((file) => !file.path.startsWith(`${WEBSITE_RESOURCE_DIRECTORY}/`)),
  );
}

export async function verifySealedResourcePackage(
  directory: string,
  manifest: StageManifest<"resource-package">,
  extraction: VerifiedExtraction,
): Promise<void> {
  await verifyStageInputs(manifest, extraction.directory, extraction.manifest);
  assert.equal(manifest.profileHash, extraction.manifest.profileHash, "Resource package profile");
  const { validation, files, websiteFiles } = await validatePackageWebsite(
    directory,
    extraction.dataset,
  );
  assert.deepEqual(
    manifest.outputs.map((file) => file.path).sort(),
    files,
    "Resource package manifest output file set",
  );
  const hashes = new Map(manifest.outputs.map((file) => [file.path, file]));
  for (const file of websiteFiles)
    assert.deepEqual(file, hashes.get(file.path), `Website output hash mismatch: ${file.path}`);
  assertPackageFileSet(directory, files);
  await verifyPackageReports(directory, manifest);
  assert.deepEqual(
    readJson(path.join(directory, VALIDATION_FILE)),
    validation,
    "Resource package validation result",
  );
}
