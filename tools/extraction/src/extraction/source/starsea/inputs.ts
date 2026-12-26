import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { IdSchema } from "@loomix/schema/common";
import { exportAssets } from "../../../client/anime-studio/index.ts";
import type { ClientSnapshot } from "../../../client/snapshot.ts";
import { within } from "../../../paths.ts";
import { profile } from "../../../profile.ts";
import { forEachConcurrent } from "../../../workflow/concurrency.ts";
import { digest } from "../../../workflow/hashing.ts";
import { readJson, writeJson } from "../../../workflow/json.ts";
import { EvidenceSourceSchema, type EvidenceSource } from "../../evidence/domain-schema.ts";
import type { IndexedAsset } from "../../types.ts";
import type { Tables } from "../decode/tables.ts";
import { readConfigAssets, type ExportedConfigAsset } from "../decode/config-assets.ts";

const directory = "prepared/starsea";
const manifestFile = `${directory}/manifest.json`;
const component = "MonoEnvProfileRegister";
const sceneSchema = z.object({ id: IdSchema, resourceId: IdSchema, realSceneId: z.number() });
const resourceSchema = z.object({
  id: IdSchema,
  scenePrefabConfigs: z.array(
    z.object({
      $type: z.string(),
      prefab: z.object({ assetPath: z.string() }).nullish(),
    }),
  ),
});
const environmentSchema = z.object({
  m_Enabled: z.literal(1),
  EnvProfileContexts: z.tuple([
    z.object({
      bApplyWhenEnable: z.literal(1),
      bLockTime: z.literal(1),
      lockTime: z.union([z.literal(0), z.literal(12)]),
    }),
  ]),
});

export type StarseaSceneTimes = ReadonlyMap<
  number,
  {
    lockedHour: 0 | 12;
    sources: EvidenceSource[];
  }
>;

// 预制体路径只用来定位环境组件，昼夜取自组件启用时实际锁定的小时。
function environmentPrefab(resource: z.infer<typeof resourceSchema>) {
  const matches = resource.scenePrefabConfigs.flatMap(({ $type, prefab }, index) => {
    if (!prefab || !/\/SceneMap_203\w+_Chong_\d+(?:_Winter)?\.prefab$/i.test(prefab.assetPath))
      return [];
    assert.ok($type.includes("FixedScenePrefabConfig"), `星屿环境预制体类型需复核 ${resource.id}`);
    return [{ container: `assets/moleres/rel/sres/${prefab.assetPath}`.toLowerCase(), index }];
  });
  assert.equal(matches.length, 1, `星屿环境预制体不唯一或缺失 ${resource.id}`);
  return matches[0];
}

function prefabSource(index: readonly IndexedAsset[], container: string) {
  const sources = [
    ...new Set(
      index
        .filter((asset) => asset.Type === "MonoBehaviour" && asset.Container === container)
        .map((asset) => asset.Source),
    ),
  ];
  const overlays = sources.filter((source) => source.includes("/Persistent/"));
  const selected = overlays.length ? overlays : sources;
  assert.equal(selected.length, 1, `星屿环境预制体来源不唯一或缺失 ${container}`);
  return selected[0];
}

export async function writeStarseaInputs(
  work: string,
  tables: Tables,
  index: readonly IndexedAsset[],
  exported: readonly ExportedConfigAsset[],
  resolvePath: ClientSnapshot["resolvePath"],
  jobs: number,
) {
  const destination = path.join(work, directory);
  fs.mkdirSync(destination, { recursive: true });
  const manifest: EvidenceSource[] = [];
  const sceneIds = new Set(tables.rows(profile.starsea.islets).map((row) => tables.uint(row, 16)));
  const scenes: { resourceId: number; asset: ExportedConfigAsset }[] = [];
  const prefabConfigs: ExportedConfigAsset[] = [];
  const resources = new Set<number>();
  const containers = new Set<string>();
  const retain = ({ name, source, pathId, file }: ExportedConfigAsset, pointer: string) => {
    const bytes = fs.readFileSync(file);
    const local = `${directory}/${name}.json`;
    fs.writeFileSync(path.join(work, local), bytes, { flag: "wx" });
    manifest.push({
      kind: "assetJson",
      source,
      pathId,
      file: local,
      pointer,
      sha256: digest(bytes),
    });
  };
  for (const asset of exported) {
    const text = fs.readFileSync(asset.file, "utf8");
    if (text.includes('"realSceneId"')) {
      const scene = sceneSchema.safeParse(JSON.parse(text));
      if (scene.success && sceneIds.has(scene.data.id))
        scenes.push({ resourceId: scene.data.resourceId, asset });
    }
    if (text.includes('"scenePrefabConfigs"') && text.includes("_Chong_"))
      prefabConfigs.push(asset);
  }
  const resourceIds = new Set(scenes.map((scene) => scene.resourceId));
  for (const asset of prefabConfigs) {
    const resource = resourceSchema.parse(readJson(asset.file));
    if (!resourceIds.has(resource.id)) continue;
    const { container, index: position } = environmentPrefab(resource);
    containers.add(container);
    resources.add(resource.id);
    retain(asset, `/scenePrefabConfigs/${position}/prefab/assetPath`);
  }
  for (const { resourceId, asset } of scenes)
    if (resources.has(resourceId)) retain(asset, "/resourceId");
  assert.ok(containers.size, "未找到星屿环境预制体");
  const staging = fs.mkdtempSync(path.join(work, "starsea-export-"));
  try {
    await forEachConcurrent(
      [...containers].sort().entries(),
      jobs,
      async ([position, container]) => {
        const source = prefabSource(index, container);
        const output = path.join(staging, String(position));
        const logFile = path.join(work, "logs", `starsea-environment-${position}.log`);
        // 同一个容器下的组件在索引中只有通用名称，按脚本名导出并检查同名组件数量。
        await exportAssets({
          input: resolvePath(source),
          output,
          game: profile.animeGame,
          types: ["MonoBehaviour", "Shader:None", "MeshRenderer:None", "SkinnedMeshRenderer:None"],
          containers: [`(?i)^${container.replaceAll(".", "\\.")}$`],
          names: [`^${component}$`],
          logFile,
        });
        const log = fs.readFileSync(logFile, "utf8");
        assert.equal(
          log
            .split(/\r?\n/)
            .filter((line) => line.endsWith(`Exporting MonoBehaviour: ${component}`)).length,
          1,
          `星屿环境组件不唯一或缺失 ${container}`,
        );
        const bytes = fs.readFileSync(path.join(output, "MonoBehaviour", `${component}.json`));
        const file = `${directory}/environment-${position}.json`;
        fs.writeFileSync(path.join(work, file), bytes);
        manifest.push({
          kind: "prefabJson",
          file,
          source,
          container,
          component,
          pointer: "/EnvProfileContexts/0/lockTime",
          sha256: digest(bytes),
        });
      },
    );
  } finally {
    fs.rmSync(staging, { recursive: true, force: true });
  }
  writeJson(
    path.join(work, manifestFile),
    manifest.sort((a, b) => a.file.localeCompare(b.file)),
  );
}

function readManifest(work: string) {
  return EvidenceSourceSchema.array().parse(readJson(path.join(work, manifestFile)));
}

export function starseaSourceFiles(work: string) {
  if (!fs.existsSync(path.join(work, manifestFile))) return [];
  return readManifest(work).map((entry) => {
    assert.ok(entry.kind === "assetJson" || entry.kind === "prefabJson");
    return entry.source;
  });
}

export function verifyStarseaExport(source: string, work: string) {
  const manifest = readManifest(work);
  assert.deepEqual(readManifest(source), manifest, "星屿场景来源与客户端不符");
  for (const { file } of manifest)
    assert.ok(
      fs.readFileSync(path.join(source, file)).equals(fs.readFileSync(path.join(work, file))),
      `星屿场景与客户端不符 ${file}`,
    );
}

export function readStarseaSceneTimes(
  work: string,
  index: readonly IndexedAsset[],
): StarseaSceneTimes {
  const configs = new Set(
    readConfigAssets(work, index).map(({ Source, Name, PathID }) => `${Source}:${Name}:${PathID}`),
  );
  const scenes = new Map<number, { resourceId: number; source: EvidenceSource }>();
  const resources = new Map<number, { container: string; source: EvidenceSource }>();
  const environments = new Map<string, { lockedHour: 0 | 12; source: EvidenceSource }>();
  for (const source of readManifest(work)) {
    assert.ok(source.kind === "assetJson" || source.kind === "prefabJson");
    const bytes = fs.readFileSync(within(work, source.file));
    assert.equal(digest(bytes), source.sha256, `星屿场景文件摘要不符 ${source.file}`);
    const data: unknown = JSON.parse(bytes.toString());
    if (source.kind === "prefabJson") {
      assert.equal(source.component, component);
      assert.equal(source.pointer, "/EnvProfileContexts/0/lockTime");
      assert.equal(prefabSource(index, source.container), source.source);
      assert.ok(!environments.has(source.container), `星屿环境组件重复 ${source.container}`);
      const { lockTime } = environmentSchema.parse(data).EnvProfileContexts[0];
      environments.set(source.container, { lockedHour: lockTime, source });
      continue;
    }
    const name = path.basename(source.file, ".json");
    assert.ok(configs.has(`${source.source}:${name}:${source.pathId}`), `星屿场景来源不符 ${name}`);
    if (source.pointer === "/resourceId") {
      const { id, resourceId } = sceneSchema.parse(data);
      assert.ok(!scenes.has(id), `星屿场景重复 ${id}`);
      scenes.set(id, { resourceId, source });
    } else {
      const resource = resourceSchema.parse(data);
      const prefab = environmentPrefab(resource);
      assert.equal(source.pointer, `/scenePrefabConfigs/${prefab.index}/prefab/assetPath`);
      assert.ok(!resources.has(resource.id), `星屿场景资源重复 ${resource.id}`);
      resources.set(resource.id, { container: prefab.container, source });
    }
  }
  return new Map(
    Array.from(scenes, ([id, scene]) => {
      const resource = resources.get(scene.resourceId);
      assert.ok(resource, `缺少星屿场景资源 ${scene.resourceId}`);
      const environment = environments.get(resource.container);
      assert.ok(environment, `缺少星屿场景环境 ${id}`);
      return [
        id,
        {
          lockedHour: environment.lockedHour,
          sources: [scene.source, resource.source, environment.source],
        },
      ];
    }),
  );
}
