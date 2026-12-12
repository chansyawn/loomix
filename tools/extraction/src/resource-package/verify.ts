import { datasetFile, translatedWebsiteLocales } from "@loomix/schema/website-resources";
import assert from "node:assert/strict";
import path from "node:path";
import { z } from "zod";
import { DatasetSchema, type Dataset } from "@loomix/schema/dataset";
import { hasCatalogItemDetail } from "@loomix/schema/catalog";
import { createGameplayTagIndex } from "@loomix/schema/gameplay-tags";
import { validateWebsiteResources } from "@loomix/resources/website-resources";
import { readProjector } from "./localization/project.ts";
import type { TagProjection } from "./localization/tags.ts";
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

export async function validatePackageWebsite(
  directory: string,
  dataset: Dataset,
  tags: TagProjection,
) {
  const content = await validateWebsiteResources(path.join(directory, WEBSITE_RESOURCE_DIRECTORY));
  if (!translatedWebsiteLocales.every((locale) => content.manifest.languages[locale]))
    throw new Error("资源包必须包含四种语言");
  const { conceptIcons } = dataset;
  if (conceptIcons) assert.deepEqual(content.imageIndex.conceptIcons, conceptIcons);
  const { gameplayTags: baseTags, ...base } = content.dataset;
  const { gameplayTags: originalTags, ...sealed } = dataset;
  assert.deepEqual(base, sealed, "Website resources must preserve the sealed game dataset");
  assert.deepEqual(
    baseTags.tags.map((tag, index) => ({
      ...tag,
      displayName: originalTags.tags[index]?.displayName === null ? null : tag.displayName,
    })),
    originalTags.tags,
    "网站标签必须保留客户端身份和层级",
  );
  const index = createGameplayTagIndex(originalTags.tags);
  const catalogIds = new Set(
    dataset.catalog.items
      .filter(hasCatalogItemDetail)
      .flatMap((item) => item.tagIds.flatMap((id) => index.ancestors(id).map((tag) => tag.id))),
  );
  for (const [locale, expected] of tags.byLocale) {
    const document = content.documents.find(({ key }) => key === datasetFile(locale))!;
    const { gameplayTags } = gameplayTagDocument.parse(JSON.parse(document.bytes.toString("utf8")));
    assert.deepEqual(gameplayTags, expected, `网站标签译文与来源不符：${locale}`);
    const missing = gameplayTags.tags.filter(
      (tag) => catalogIds.has(tag.id) && !tag.displayName?.trim(),
    );
    if (missing.length)
      throw new Error(
        `图鉴标签缺少 ${locale} 名称：${missing.map((tag) => tag.internalName).join("、")}`,
      );
  }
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
  return {
    validation: {
      passed: true,
      datasetId: dataset.context.datasetId,
      items: dataset.catalog.items.length,
      imageFileCount: content.imageFiles.length,
      gameplayTagNames: { ...tags.report, catalog: catalogIds.size },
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
    readProjector(extraction.directory, extraction.dataset).tags,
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
