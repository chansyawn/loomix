import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { z } from "zod";
import { IdSchema } from "@loomix/schema/common";
import { profile } from "../../../profile.ts";
import { digest } from "../../../workflow/hashing.ts";
import { readJson, writeJson } from "../../../workflow/json.ts";
import type { EvidenceSource } from "../../evidence/domain-schema.ts";
import type { IndexedAsset } from "../../types.ts";
import { configAssetName, readConfigAssets } from "../decode/config-assets.ts";
import type { ExportedConfigAsset } from "../decode/config-assets.ts";

const { configPackage, trackerName } = profile.vignettes;
const directory = "prepared/vignette-discovery";
const manifestFile = `${directory}/manifest.json`;
const unlockType = "miHoYo.HYG.HYGProtoTool.Effect_UnlockHabitat, Assembly-CSharp";
const questTextId = /^quest_chapter_\d+_task_(\d+)_step_\d+_name$/;

const locatorSchema = z.strictObject({
  name: z.string().regex(configAssetName),
  source: z.string().min(1).optional(),
  pathId: z.string().min(1),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
});
const manifestSchema = z.strictObject({ tracker: locatorSchema, tasks: locatorSchema.array() });
const taskSchema = z.object({
  name_l10n: z.object({ textId: z.string().regex(questTextId) }),
  taskeffects: z.object({ $type: z.string() }).passthrough().array(),
});
const unlockSchema = z.object({ habitatIdList: IdSchema.array().min(1) });
const trackerSchema = z.object({ isobsolete: z.boolean(), conditionjson: z.string() });
const trackersSchema = z.record(z.string(), z.unknown());

function taskUnlocks(input: unknown) {
  const task = taskSchema.safeParse(input);
  if (!task.success) return [];
  const taskId = IdSchema.parse(Number(questTextId.exec(task.data.name_l10n.textId)?.[1]));
  return task.data.taskeffects.flatMap((effect, index) => {
    if (effect.$type !== unlockType) return [];
    const { habitatIdList } = unlockSchema.parse(effect);
    return habitatIdList.map((templateId, target) => ({
      taskId,
      templateId,
      pointer: `/taskeffects/${index}/habitatIdList/${target}`,
    }));
  });
}

export function writeVignetteDiscovery(work: string, exported: readonly ExportedConfigAsset[]) {
  const destination = path.join(work, directory);
  fs.mkdirSync(destination, { recursive: true });
  const names = new Set<string>();
  const retain = ({ name, source, pathId }: ExportedConfigAsset, bytes: Buffer) => {
    assert.ok(!names.has(name), `Duplicate vignette discovery object ${name}`);
    names.add(name);
    fs.writeFileSync(path.join(destination, `${name}.json`), bytes);
    return { name, source, pathId, sha256: digest(bytes) };
  };
  const trackers = exported.filter((asset) => asset.name === trackerName);
  assert.equal(trackers.length, 1, `Exact vignette discovery object ${trackerName}`);
  const tracker = retain(trackers[0], fs.readFileSync(trackers[0].file));
  const tasks = exported.flatMap((entry) => {
    if (entry.name === trackerName) return [];
    const bytes = fs.readFileSync(entry.file);
    const text = bytes.toString();
    if (!text.includes(unlockType) || !taskUnlocks(JSON.parse(text)).length) return [];
    return [retain(entry, bytes)];
  });
  writeJson(path.join(work, manifestFile), { tracker, tasks });
}

export interface DiscoveryEvidence {
  task(templateId: number): { taskId: number; source: EvidenceSource } | undefined;
  tracker(key: number): { condition: unknown; source: EvidenceSource } | undefined;
}

export function readVignetteDiscovery(work: string, index: IndexedAsset[]): DiscoveryEvidence {
  const manifest = manifestSchema.parse(readJson(path.join(work, manifestFile)));
  assert.equal(manifest.tracker.name, trackerName);
  const locators = new Set(
    readConfigAssets(work, index).map((asset) => `${asset.Source}:${asset.Name}:${asset.PathID}`),
  );
  const load = ({
    name,
    source = configPackage,
    pathId,
    sha256,
  }: z.infer<typeof locatorSchema>) => {
    assert.ok(
      locators.has(`${source}:${name}:${pathId}`),
      `Exact vignette discovery locator ${name}`,
    );
    const file = `${directory}/${name}.json`;
    const bytes = fs.readFileSync(path.join(work, file));
    assert.equal(digest(bytes), sha256, `Frozen vignette discovery JSON ${name}`);
    return {
      input: JSON.parse(bytes.toString()) as unknown,
      source: (pointer: string): EvidenceSource => ({
        kind: "assetJson",
        file,
        source,
        pathId,
        pointer,
        sha256,
      }),
    };
  };
  const tracker = load(manifest.tracker);
  const trackers = trackersSchema.parse(tracker.input);
  const tasks = new Map<number, { taskId: number; source: EvidenceSource }>();
  for (const entry of manifest.tasks) {
    const { input, source } = load(entry);
    const unlocks = taskUnlocks(input);
    assert.ok(unlocks.length, `Missing vignette unlock effect ${entry.name}`);
    for (const { templateId, taskId, pointer } of unlocks) {
      if (!tasks.has(templateId)) tasks.set(templateId, { taskId, source: source(pointer) });
    }
  }
  return {
    task: (templateId) => tasks.get(templateId),
    tracker: (key) => {
      const entry = trackers[key];
      if (entry === undefined) return;
      const rule = trackerSchema.parse(entry);
      if (!rule.isobsolete)
        return {
          condition: JSON.parse(rule.conditionjson) as unknown,
          source: tracker.source(`/${key}/conditionjson`),
        };
    },
  };
}

export function vignetteSourceFiles(work: string): string[] {
  const file = path.join(work, manifestFile);
  if (!fs.existsSync(file)) return [];
  const { tracker, tasks } = manifestSchema.parse(readJson(file));
  return [...new Set([tracker, ...tasks].map((asset) => asset.source ?? configPackage))];
}

export function verifyVignetteDiscoveryExport(
  source: string,
  exported: readonly ExportedConfigAsset[],
) {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "loomix-verify-vignettes-"));
  try {
    writeVignetteDiscovery(work, exported);
    const locators = (work: string) => {
      const { tracker, tasks } = manifestSchema.parse(readJson(path.join(work, manifestFile)));
      return [tracker, ...tasks].map((entry) => ({
        ...entry,
        source: entry.source ?? configPackage,
      }));
    };
    assert.deepEqual(
      locators(work),
      locators(source),
      "Vignette discovery object locators and bytes match the client snapshot",
    );
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
}
