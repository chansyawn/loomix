import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test, expect } from "vite-plus/test";
import { clientReadRecordsFixture } from "./fixtures/client-read-records.ts";
import {
  emptyFlowerBreeding,
  extractionIdentityFixture,
  freezeAdmissionsFixture,
  freezeFlowerFixture,
} from "./fixtures/flower-breeding.ts";
import { CLIENT_READ_RECORDS_FILE, DATASET_FILE, FIELD_PROVENANCE_FILE } from "./files.ts";
import { assemble } from "./assemble/index.ts";
import { writeAssembly, readCandidate, readVerifiedExtraction, sealExtraction } from "./bundle.ts";
import { digest, inventory } from "../workflow/hashing.ts";
import { readJson, writeJson } from "../workflow/json.ts";
import { STAGE_MANIFEST_VERSION, stageManifestFile } from "../workflow/manifest.ts";
import type { StageManifest } from "../workflow/manifest.ts";
import { extractionId } from "../workflow/extraction-identity.ts";
import { flowerBreedingFile } from "./external/flower-breeding.ts";

const inputs = { id: digest("environment"), sha256: digest([]), files: [] };
const implementation = "a".repeat(64);
const profileHash = "b".repeat(64);
const tools = { animeStudio: digest("tool") };
const identityInputs = extractionIdentityFixture(
  inputs,
  { implementation, profileHash, tools },
  emptyFlowerBreeding().sha256,
);

async function build(
  staging: string,
  id: string,
): Promise<Omit<StageManifest<"extraction">, "createdAt" | "outputs">> {
  const observations = clientReadRecordsFixture(id);
  writeJson(path.join(staging, CLIENT_READ_RECORDS_FILE), observations);
  writeJson(path.join(staging, "originals.json"), []);
  writeJson(path.join(staging, "videos.json"), []);
  freezeAdmissionsFixture(staging);
  const flower = freezeFlowerFixture(staging);
  writeAssembly(staging, assemble(observations, [], flower));
  return {
    stageManifestVersion: STAGE_MANIFEST_VERSION,
    kind: "extraction",
    id,
    status: "verified",
    inputs,
    identityInputs,
    implementation,
    profileHash,
    tools,
    result: { passed: true, validation: "passed", failures: [] },
  };
}

const accept = () => undefined;

test("失败构建不封存；有效结果验证后复用，不调用会失败的构建，也不依赖缓存存活", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "loomix-seal-"));
  const id = extractionId(identityInputs);
  const directory = path.join(root, `1.0.0--${id.slice(0, 12)}`);
  const destination = { id, directory };
  try {
    await expect(
      sealExtraction(
        destination,
        async (staging) => {
          fs.writeFileSync(path.join(staging, "partial"), "partial");
          throw new Error("failed build");
        },
        accept,
      ),
    ).rejects.toThrow("failed build");
    expect(fs.existsSync(directory)).toBe(false);
    await expect(
      sealExtraction(
        destination,
        (staging) => build(staging, `${id.slice(0, 12)}${"d".repeat(52)}`),
        accept,
      ),
    ).rejects.toThrow("Extraction seal identity mismatch");
    await expect(
      sealExtraction(
        destination,
        (staging) => build(staging, id),
        () => {
          throw new Error("failed acceptance");
        },
      ),
    ).rejects.toThrow("failed acceptance");
    expect(fs.existsSync(directory)).toBe(false);
    const fresh = await sealExtraction(destination, (staging) => build(staging, id), accept);
    expect(fresh.accepted).toBe(true);
    const before = await inventory(directory);
    fs.mkdirSync(path.join(root, "cache"));
    fs.rmSync(path.join(root, "cache"), { recursive: true });
    const reused = await sealExtraction(
      destination,
      async () => {
        throw new Error("must never rebuild a valid seal");
      },
      () => {
        throw new Error("must never run build acceptance for a reused seal");
      },
    );
    expect(reused).toEqual({ bundle: fresh.bundle, accepted: false });
    expect(await inventory(directory)).toEqual(before);
    expect((await readVerifiedExtraction(directory)).dataset.context.datasetId).toBe(id);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("仅在封存完整性损坏时隔离旧目录；新封存必须覆盖精确文件集", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "loomix-seal-corrupt-"));
  const id = extractionId(identityInputs);
  const directory = path.join(root, `1.0.0--${id.slice(0, 12)}`);
  const destination = { id, directory };
  try {
    await sealExtraction(destination, (staging) => build(staging, id), accept);
    fs.writeFileSync(path.join(directory, DATASET_FILE), "corrupt");
    await sealExtraction(destination, (staging) => build(staging, id), accept);
    expect((await readVerifiedExtraction(directory)).manifest.id).toBe(id);
    expect(fs.readdirSync(root).filter((name) => name.includes(".corrupt-"))).toHaveLength(1);
    fs.writeFileSync(path.join(directory, "unexpected"), "polluted");
    await expect(readVerifiedExtraction(directory)).rejects.toThrow("file set");
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("封存要求统一的小栖地数据，且旧格式须重新提取", () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "loomix-vignettes-"));
  try {
    const observations = clientReadRecordsFixture();
    writeJson(path.join(directory, CLIENT_READ_RECORDS_FILE), observations);
    writeJson(path.join(directory, "originals.json"), []);
    writeJson(path.join(directory, "videos.json"), []);
    const flower = freezeFlowerFixture(directory);
    writeAssembly(directory, assemble(observations, [], flower));
    const bundle = readCandidate(directory);
    expect(bundle.dataset.vignettes).toEqual({ templates: [], fallbackItems: [] });
    expect(readJson(path.join(directory, FIELD_PROVENANCE_FILE))).toMatchObject({
      kind: "field-provenance",
      datasetId: bundle.dataset.context.datasetId,
    });
    const { vignettes: _vignettes, ...incomplete } = bundle.dataset;
    writeJson(path.join(directory, DATASET_FILE), incomplete);
    expect(() => readCandidate(directory)).toThrow("vignettes");
    writeJson(path.join(directory, CLIENT_READ_RECORDS_FILE), {
      ...observations,
      context: { ...observations.context, formatVersion: 15 },
    });
    expect(() => readCandidate(directory)).toThrow("请重新提取");
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

test("读取封存时拒绝被改写的图标索引，并为缺少索引的旧产物提示重新提取", ({ onTestFinished }) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "loomix-client-icons-"));
  onTestFinished(() => fs.rmSync(directory, { recursive: true, force: true }));
  const observations = clientReadRecordsFixture();
  writeJson(path.join(directory, CLIENT_READ_RECORDS_FILE), observations);
  writeJson(path.join(directory, "originals.json"), []);
  writeJson(path.join(directory, "videos.json"), []);
  const flower = freezeFlowerFixture(directory);
  const assembly = assemble(observations, [], flower);
  writeAssembly(directory, assembly);
  const neighbors = path.join(directory, "neighbor-images.json");
  writeJson(neighbors, { ...assembly.neighborImages, datasetId: "a".repeat(64) });
  expect(() => readCandidate(directory)).toThrow("Neighbor image index");
  fs.unlinkSync(neighbors);
  expect(() => readCandidate(directory)).toThrow("缺少友邻图像索引");
  writeAssembly(directory, assembly);
  const index = path.join(directory, "client-icons.json");
  writeJson(index, { ...assembly.clientIcons, version: 1 });
  expect(() => readCandidate(directory)).toThrow("Client icon index");
  fs.unlinkSync(index);
  expect(() => readCandidate(directory)).toThrow("请重新提取");
});

test("重写外部 JSON 和输出清单不能沿用原提取身份", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "loomix-seal-external-"));
  const id = extractionId(identityInputs);
  const directory = path.join(root, `1.0.0--${id.slice(0, 12)}`);
  try {
    await expect(
      sealExtraction(
        { id, directory },
        async (staging) => {
          const metadata = await build(staging, id);
          fs.appendFileSync(path.join(staging, "source", flowerBreedingFile), "\n");
          return metadata;
        },
        accept,
      ),
    ).rejects.toThrow("Frozen external input identity");
    expect(fs.existsSync(directory)).toBe(false);
    await expect(
      sealExtraction(
        { id, directory },
        (staging) => build(staging, id),
        ({ directory: staging }) => {
          fs.appendFileSync(path.join(staging, "source", flowerBreedingFile), "\n");
        },
      ),
    ).rejects.toThrow("Hash mismatch");
    expect(fs.existsSync(directory)).toBe(false);
    await sealExtraction({ id, directory }, (staging) => build(staging, id), accept);
    const { manifest } = await readVerifiedExtraction(directory, id);
    const file = `source/${flowerBreedingFile}`;
    fs.appendFileSync(path.join(directory, file), "\n");
    const manifestFile = stageManifestFile("extraction");
    const outputs = (await inventory(directory)).filter(({ path }) => path !== manifestFile);
    writeJson(path.join(directory, manifestFile), { ...manifest, outputs });
    await expect(readVerifiedExtraction(directory, id)).rejects.toThrow(
      "Frozen external input identity",
    );
    const { sha256 } = outputs.find(({ path }) => path === file)!;
    const changedInputs = { ...identityInputs, external: [{ path: file, sha256 }] };
    expect(extractionId(changedInputs)).not.toBe(id);
    writeJson(path.join(directory, manifestFile), {
      ...manifest,
      identityInputs: changedInputs,
      outputs,
    });
    await expect(readVerifiedExtraction(directory, id)).rejects.toThrow("identity inputs mismatch");
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
