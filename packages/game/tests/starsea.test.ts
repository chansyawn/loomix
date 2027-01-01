import type { CreatureSpawn, Starsea } from "@loomix/schema/starsea";
import { expect, test } from "vite-plus/test";
import {
  creatureSpawnChance,
  isletGroups,
  isletSpawnTiers,
  levelProbabilities,
} from "../src/starsea.ts";

test("登岛概率按权重总和换算，保留中间空等级", () => {
  expect(levelProbabilities([100, 35, 10])).toEqual([100 / 145, 35 / 145, 10 / 145]);
  expect(levelProbabilities([55, 35, 0, 10])).toEqual([0.55, 0.35, 0, 0.1]);
  expect(levelProbabilities([])).toEqual([]);
});

test("生物表只比较可登岛等级，第四级复用第三档，空等级不使后续档位前移", () => {
  expect(isletSpawnTiers([])).toEqual([]);
  expect(isletSpawnTiers([100])).toEqual([{ tier: 0, levels: [1] }]);
  expect(isletSpawnTiers([55, 35, 8, 2])).toEqual([
    { tier: 0, levels: [1] },
    { tier: 1, levels: [2] },
    { tier: 2, levels: [3, 4] },
  ]);
  expect(isletSpawnTiers([55, 35, 0, 10]).at(-1)).toEqual({ tier: 2, levels: [4] });
});

test("单岛展示名单仅定位刷新组，小栖地条件和未列出的候选仍参与各档分母", () => {
  const regular: CreatureSpawn = {
    tagId: 37,
    variant: "regular",
    candidates: [
      { itemId: 11, weights: [5, 40, 3], vignetteId: null },
      { itemId: 12, weights: [20, 10, 4], vignetteId: 27 },
    ],
  };
  const islet: Starsea["islets"][number] = {
    id: 1,
    name: "测试岛",
    iconStyleId: 1,
    lockedHour: 12,
    requiredDistinctVisits: null,
    levelWeights: [100],
    illustration: null,
    displayedCreatureIds: [11],
    displayedSpecialtyIds: null,
  };
  const night: CreatureSpawn = { ...regular, variant: "night" };
  const groups = [regular, night];
  expect(isletGroups(islet, groups)).toEqual([regular]);
  expect(isletGroups({ ...islet, lockedHour: 0 }, groups)).toEqual([night]);
  expect(isletGroups({ ...islet, displayedCreatureIds: null }, groups)).toEqual([]);
  expect(creatureSpawnChance(regular, 11)).toEqual({ shares: [0.2, 0.8, 3 / 7], vignetteId: null });
  expect(creatureSpawnChance(regular, 12)).toEqual({ shares: [0.8, 0.2, 4 / 7], vignetteId: 27 });
  expect(creatureSpawnChance(regular, 13)).toBeUndefined();
});
