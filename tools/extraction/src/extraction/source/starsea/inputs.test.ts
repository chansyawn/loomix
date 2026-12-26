import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test } from "vite-plus/test";
import { digest } from "../../../workflow/hashing.ts";
import { writeJson } from "../../../workflow/json.ts";
import { readStarseaSceneTimes } from "./inputs.ts";

test("星屿锁时按场景资源关联并读取启用的组件，不能由路径编号推断", ({ onTestFinished }) => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "loomix-starsea-time-"));
  onTestFinished(() => fs.rmSync(work, { recursive: true, force: true }));
  const source = "game/Persistent/data.blk";
  const scene = "game/StreamingAssets/scene.blk";
  const assetPath = "Scene/Map/2_ResourceStar/SceneMap_203Test_Chong_01.prefab";
  const container = `assets/moleres/rel/sres/${assetPath.toLowerCase()}`;
  const index = [
    { Source: source, Name: "00000001", Type: "MiHoYoBinData", PathID: "1" },
    { Source: source, Name: "00000002", Type: "MiHoYoBinData", PathID: "2" },
    { Source: scene, Container: container, Type: "MonoBehaviour", PathID: "3" },
  ];
  writeJson(path.join(work, "prepared/active-config-source.json"), { dataBundles: [source] });
  function freeze(name: string, data: unknown) {
    const file = `prepared/starsea/${name}.json`;
    const bytes = Buffer.from(JSON.stringify(data));
    fs.writeFileSync(path.join(work, file), bytes);
    return { file, sha256: digest(bytes) };
  }
  fs.mkdirSync(path.join(work, "prepared/starsea"));
  const configs = [
    {
      kind: "assetJson",
      source,
      pathId: "1",
      pointer: "/resourceId",
      ...freeze("00000001", { id: 7, realSceneId: 0, resourceId: 8 }),
    },
    {
      kind: "assetJson",
      source,
      pathId: "2",
      pointer: "/scenePrefabConfigs/0/prefab/assetPath",
      ...freeze("00000002", {
        id: 8,
        scenePrefabConfigs: [{ $type: "FixedScenePrefabConfig", prefab: { assetPath } }],
      }),
    },
  ];
  const context = { bApplyWhenEnable: 1, bLockTime: 1, lockTime: 0 };
  function read(contexts: (typeof context)[], enabled = 1) {
    writeJson(path.join(work, "prepared/starsea/manifest.json"), [
      ...configs,
      {
        kind: "prefabJson",
        source: scene,
        container,
        component: "MonoEnvProfileRegister",
        pointer: "/EnvProfileContexts/0/lockTime",
        ...freeze("environment-0", { m_Enabled: enabled, EnvProfileContexts: contexts }),
      },
    ]);
    return readStarseaSceneTimes(work, index).get(7);
  }

  expect(read([context])?.lockedHour).toBe(0);
  expect(read([{ ...context, lockTime: 12 }])?.lockedHour).toBe(12);
  expect(() => read([{ ...context, lockTime: 18 }])).toThrow();
  expect(() => read([{ ...context, bApplyWhenEnable: 0 }])).toThrow();
  expect(() => read([{ ...context, bLockTime: 0 }])).toThrow();
  expect(() => read([context], 0)).toThrow();
  expect(() => read([context, context])).toThrow();
});
