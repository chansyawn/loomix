import { installedResources } from "@loomix/resources/website-resources";
import { websiteViewLocales } from "@loomix/schema/website-resources";
import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { digest, inventory } from "../workflow/hashing.ts";
import {
  publishManifest,
  readManifest,
  resolveStage,
  STAGE_MANIFEST_VERSION,
  stageInputs,
  stageManifestFile,
  stageOutput,
} from "../workflow/manifest.ts";
import { clientReadRecordsFixture } from "../extraction/fixtures/client-read-records.ts";
import {
  extractionIdentityFixture,
  freezeAdmissionsFixture,
  freezeFlowerFixture,
} from "../extraction/fixtures/flower-breeding.ts";
import { extractionId as computeExtractionId } from "../workflow/extraction-identity.ts";
import { CLIENT_READ_RECORDS_FILE } from "../extraction/files.ts";
import { assemble } from "../extraction/assemble/index.ts";
import { readVerifiedExtraction, writeAssembly } from "../extraction/bundle.ts";
import { writeJson } from "../workflow/json.ts";
import { buildAndInstallResourcePackage, buildResourcePackage } from "./build.ts";
import { installLocalResources } from "./install.ts";
import { IMAGE_PROCESSING_REPORT_FILE, WEBSITE_RESOURCE_DIRECTORY } from "./files.ts";
import { verifyResourcePackage } from "../verify.ts";
import { verifyCandidate } from "../extraction/verify.ts";
import type { ExtractionStage } from "../extraction/build.ts";

vi.mock("./localization/messages.ts", () => ({ syncClientMessages: vi.fn() }));
vi.mock("./localization/project.ts", async () => {
  const { projectTagNames } = await import("./localization/tags.ts");
  return {
    readProjector: (_directory: string, dataset: import("@loomix/schema/dataset").Dataset) => ({
      project: (locale: import("@loomix/schema/website-resources").TranslatedWebsiteLocale) => ({
        dataset: { ...dataset, context: { ...dataset.context, locale } },
        missingDescriptions: [],
      }),
      tags: projectTagNames({ tags: [], names: new Map() }, () => null, {}),
    }),
  };
});
vi.mock("../workflow/identity.ts", () => ({
  profileHash: "a".repeat(64),
  implementationRevision: async () => "b".repeat(64),
}));
vi.mock("../extraction/verify.ts", () => ({
  verifyCandidate: vi.fn(),
}));
vi.mock("../environment/verify.ts", () => ({
  verifyEnvironment: (directory: string) => readManifest(directory, "environment"),
}));

const workspace = vi.hoisted(() => ({ root: "" }));
vi.mock("../paths.ts", async (original) => ({
  ...(await original<typeof import("../paths.ts")>()),
  get websiteDirectory() {
    return `${workspace.root}/installed`;
  },
  cacheRoot: () => `${workspace.root}/cache`,
  artifactsRoot: () => workspace.root,
}));

let extractionId: string;
const environmentId = "d".repeat(64);
const clientSnapshotId = digest([]);
const snapshotName = `1.0.0-d1729823-r1698995-m6985709--${clientSnapshotId.slice(0, 12)}`;
const stage = {
  stageManifestVersion: STAGE_MANIFEST_VERSION,
  status: "verified",
  createdAt: "2026-10-26T00:00:00.000Z",
  implementation: "b".repeat(64),
  profileHash: "a".repeat(64),
  tools: { animeStudio: digest("tool") },
  result: { passed: true, validation: "passed", failures: [] },
} as const;

beforeEach(async () => {
  vi.clearAllMocks();
  workspace.root = fs.mkdtempSync(path.join(os.tmpdir(), "loomix-package-"));
  const installed = path.join(workspace.root, "installed");
  fs.mkdirSync(installed);
  fs.writeFileSync(path.join(installed, ".gitkeep"), "placeholder");
  const { directory: environment } = stageOutput("environment", environmentId, snapshotName);
  fs.mkdirSync(environment, { recursive: true });
  writeJson(path.join(environment, "fixture.json"), {});
  await publishManifest(environment, {
    ...stage,
    result: { ...stage.result, failures: [] },
    kind: "environment",
    id: environmentId,
    clientSnapshotId,
    inputs: { id: clientSnapshotId, files: [], sha256: clientSnapshotId },
    outputs: await inventory(environment),
  });
  const inputs = await stageInputs(environment, await readManifest(environment, "environment"));
  const records = clientReadRecordsFixture();
  const flower = freezeFlowerFixture(workspace.root);
  const identityInputs = extractionIdentityFixture(inputs, stage, flower.sha256);
  extractionId = computeExtractionId(identityInputs);
  records.context.datasetId = extractionId;
  const { directory: bundle } = stageOutput("extraction", extractionId, environment);
  fs.mkdirSync(bundle, { recursive: true });
  fs.renameSync(path.join(workspace.root, "source"), path.join(bundle, "source"));
  freezeAdmissionsFixture(bundle);
  writeJson(path.join(bundle, CLIENT_READ_RECORDS_FILE), records);
  writeJson(path.join(bundle, "originals.json"), []);
  writeJson(path.join(bundle, "videos.json"), []);
  writeJson(path.join(bundle, "validation.json"), { passed: true, datasetId: extractionId });
  writeAssembly(bundle, assemble(records, [], flower));
  await publishManifest(bundle, {
    ...stage,
    result: { ...stage.result, failures: [] },
    kind: "extraction",
    id: extractionId,
    inputs,
    identityInputs,
    outputs: await inventory(bundle),
  });
});

afterEach(() => fs.rmSync(workspace.root, { recursive: true, force: true }));

async function extractionStage(accepted: boolean): Promise<ExtractionStage> {
  const stage = resolveStage("extraction", extractionId);
  return {
    ...stage,
    bundle: await readVerifiedExtraction(stage.directory, stage.id),
    accepted,
    snapshotCheckpoint: { id: clientSnapshotId, directory: workspace.root, state: "test" },
  };
}

test("同一提取结果重复打包时复验并复用封存，安装后的资源字节与包内一致", async () => {
  const installed = path.join(workspace.root, "installed");
  const before = await inventory(installed);
  const resourcePackage = await buildResourcePackage(extractionId);
  const { directory } = resourcePackage;
  const sealed = await inventory(directory);
  const extractionDirectory = resolveStage("extraction", extractionId).directory;
  expect(await buildResourcePackage(path.basename(extractionDirectory))).toEqual(resourcePackage);
  expect(await inventory(directory)).toEqual(sealed);
  expect(await inventory(installed)).toEqual(before);
  const manifest = await verifyResourcePackage(resourcePackage);
  expect(manifest.outputs.map((file) => file.path)).toEqual(
    expect.arrayContaining([
      ...websiteViewLocales.flatMap((locale) => [
        `${WEBSITE_RESOURCE_DIRECTORY}/${locale}/dataset.json`,
        `${WEBSITE_RESOURCE_DIRECTORY}/${locale}/search-index.json`,
      ]),
      `${WEBSITE_RESOURCE_DIRECTORY}/image-index.json`,
      `${WEBSITE_RESOURCE_DIRECTORY}/video-inventory.json`,
      `${WEBSITE_RESOURCE_DIRECTORY}/zh-CN/hair-dyeing/index.json`,
      `${WEBSITE_RESOURCE_DIRECTORY}/ja/hair-dyeing/index.json`,
    ]),
  );
  expect(manifest.inputs.files.map((file) => file.path)).toContain(CLIENT_READ_RECORDS_FILE);
  expect(manifest.outputs.map((file) => file.path)).toContain(IMAGE_PROCESSING_REPORT_FILE);
  expect(await installLocalResources(path.basename(directory))).toEqual(resourcePackage);
  expect(await inventory(installedResources(installed).directory)).toEqual(
    await inventory(path.join(directory, WEBSITE_RESOURCE_DIRECTORY)),
  );
  expect(fs.readFileSync(path.join(installed, ".gitkeep"), "utf8")).toBe("placeholder");
});

test("资源包拒绝上游清单变化与多余文件，并隔离损坏目录后重建", async () => {
  const resourcePackage = await buildResourcePackage(extractionId);
  const { id, directory } = resourcePackage;
  const { directory: environment } = resolveStage("environment", environmentId);
  const file = path.join(environment, stageManifestFile("environment"));
  const original = fs.readFileSync(file);
  const manifest = await readManifest(environment, "environment");
  await publishManifest(environment, { ...manifest, createdAt: "2026-10-27T00:00:00.000Z" });
  await expect(verifyResourcePackage(resourcePackage)).rejects.toThrow(
    "input inventory does not match environment",
  );
  fs.writeFileSync(file, original);
  fs.writeFileSync(path.join(directory, "unrelated.json"), "{}");
  await expect(verifyResourcePackage(resourcePackage)).rejects.toThrow(
    "Sealed resource package file set",
  );
  expect(await buildResourcePackage(extractionId)).toEqual(resourcePackage);
  expect((await verifyResourcePackage(resourcePackage)).id).toBe(id);
  expect(
    fs
      .readdirSync(path.dirname(directory))
      .some((name) => name.startsWith(`${path.basename(directory)}.corrupt-`)),
  ).toBe(true);
});

test("独立验收与复用都拒绝和网站文件摘要不符的资源包阶段清单", async () => {
  const resourcePackage = await buildResourcePackage(extractionId);
  const { directory, id } = resourcePackage;
  const manifest = await readManifest(directory, "resource-package", id);
  writeJson(path.join(directory, stageManifestFile("resource-package")), {
    ...manifest,
    outputs: manifest.outputs.map((file) =>
      file.path === `${WEBSITE_RESOURCE_DIRECTORY}/resource-manifest.json`
        ? { ...file, sha256: "0".repeat(64) }
        : file,
    ),
  });
  await expect(verifyResourcePackage(resourcePackage)).rejects.toThrow(
    "Website output hash mismatch",
  );
  expect(await buildResourcePackage(extractionId)).toEqual(resourcePackage);
  expect((await verifyResourcePackage(resourcePackage)).outputs).toEqual(manifest.outputs);
});

test("新包和既有包都复用本次提取业务验收，安装既有提取时补做业务验收", async () => {
  const stage = await extractionStage(true);
  const resourcePackage = await buildAndInstallResourcePackage(stage);
  expect(verifyCandidate).not.toHaveBeenCalled();
  const installed = path.join(workspace.root, "installed");
  expect(await inventory(installedResources(installed).directory)).toEqual(
    await inventory(path.join(resourcePackage.directory, WEBSITE_RESOURCE_DIRECTORY)),
  );
  expect(await buildAndInstallResourcePackage(stage)).toEqual(resourcePackage);
  expect(verifyCandidate).not.toHaveBeenCalled();
  const reused = await extractionStage(false);
  expect(await buildAndInstallResourcePackage(reused)).toEqual(resourcePackage);
  expect(verifyCandidate).toHaveBeenCalledExactlyOnceWith(reused.bundle);
});

test("新资源包引用既有提取结果时执行完整的安装验收", async () => {
  const stage = await extractionStage(false);
  await buildAndInstallResourcePackage(stage);
  expect(verifyCandidate).toHaveBeenCalledExactlyOnceWith(stage.bundle);
});

test("同次安装复核原始清单与磁盘文件，失败时保留本地资源", async () => {
  const stage = await extractionStage(true);
  const resourcePackage = await buildResourcePackage(extractionId);
  const verification = {
    extraction: stage,
    package: await readManifest(resourcePackage.directory, "resource-package"),
  };
  const report = path.join(resourcePackage.directory, IMAGE_PROCESSING_REPORT_FILE);
  const reportBytes = fs.readFileSync(report);
  fs.appendFileSync(report, "\n");
  await expect(installLocalResources(resourcePackage.id, verification)).rejects.toThrow(
    "Hash mismatch",
  );
  fs.writeFileSync(report, reportBytes);
  const websiteFile = path.join(resourcePackage.directory, "website/resource-manifest.json");
  const websiteBytes = fs.readFileSync(websiteFile);
  fs.appendFileSync(websiteFile, "\n");
  await expect(installLocalResources(resourcePackage.id, verification)).rejects.toThrow(
    "Website resource bytes changed during installation",
  );
  fs.writeFileSync(websiteFile, websiteBytes);
  const file = path.join(stage.directory, CLIENT_READ_RECORDS_FILE);
  const original = fs.readFileSync(file);
  fs.appendFileSync(file, "\n");
  await expect(installLocalResources(resourcePackage.id, verification)).rejects.toThrow(
    "Hash mismatch",
  );
  fs.writeFileSync(file, original);
  const replacement = { ...stage.bundle.manifest, createdAt: "2026-10-27T00:00:00.000Z" };
  await publishManifest(stage.directory, replacement);
  await expect(installLocalResources(resourcePackage.id, verification)).rejects.toThrow(
    "Sealed extraction manifest changed",
  );
  expect((await inventory(path.join(workspace.root, "installed"))).map(({ path }) => path)).toEqual(
    [".gitkeep"],
  );
});

test("打包、验收和安装遇到旧阶段格式时提示重新生成", async () => {
  const resourcePackage = await buildResourcePackage(extractionId);
  const { directory: bundle } = resolveStage("extraction", extractionId);
  const extraction = await readManifest(bundle, "extraction");
  for (const stageManifestVersion of [3, 4, 5, 6]) {
    writeJson(path.join(bundle, stageManifestFile("extraction")), {
      ...extraction,
      stageManifestVersion,
    });
    await expect(buildResourcePackage(extractionId)).rejects.toThrow(/refresh/);
    await expect(verifyResourcePackage(resourcePackage)).rejects.toThrow(/refresh/);
    await expect(installLocalResources(resourcePackage.id)).rejects.toThrow(/refresh/);
  }
  expect((await inventory(path.join(workspace.root, "installed"))).map(({ path }) => path)).toEqual(
    [".gitkeep"],
  );
});
