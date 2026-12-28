import { expect, test } from "vite-plus/test";
import {
  cropGrowthStages,
  indexPlantSeeds,
  matureFormsCoverHarvests,
  plantGrowth,
  seedGrowth,
} from "./growth";
import { plantItemFixture, plantSeedFixture, plantsDataFixture } from "./fixture";
import type { PlantGrowth, PlantStock } from "./model";

const growth: Extract<PlantGrowth, { kind: "crop" }> = {
  kind: "crop",
  harvestCount: 2,
  initialStageIds: [11],
  matureStages: [
    { stageId: 13, tag: null, rank: null },
    { stageId: 12, tag: null, rank: null },
  ],
  regrowthStageIds: [11],
  witheredStageId: 14,
  stages: [
    { stageItemId: 11, rarity: null, name: "幼苗", image: null, relatedPlantId: null },
    { stageItemId: 12, rarity: null, name: "成熟", image: "first", relatedPlantId: 1 },
    { stageItemId: 13, rarity: null, name: "变异", image: "second", relatedPlantId: 2 },
    { stageItemId: 14, rarity: null, name: "枯萎", image: null, relatedPlantId: null },
  ],
};

const seed = plantSeedFixture({ id: 10, plantIds: [1, 2], growth });
const stocks: PlantStock[] = [1, 2].map((id) => ({
  ...plantItemFixture({ id: 11 + id }),
  stockCategory: "cropPlant",
  areaLoad: 200,
  harvest: plantItemFixture({ id }),
}));

test.each([seed.id, 11, 14])("种子、幼苗和枯萎株 %i 显示代表株和全部成熟形态", (id) => {
  const stages = cropGrowthStages(growth, id);
  expect(stages.sequence.map(({ stageItemId }) => stageItemId)).toEqual([11, 13, 14]);
  expect(stages.mature.map(({ stageItemId }) => stageItemId)).toEqual([13, 12]);
  expect(stages.regrowth).toEqual([]);
  expect(seedGrowth(seed, stocks, id).stages[1]).not.toHaveProperty("harvest");
});

test("按植株关联成熟形态，只有完整的一一对应关系能合并收获物列表", () => {
  const harvests = [plantItemFixture({ id: 1 }), plantItemFixture({ id: 2 })];
  const group = seedGrowth(seed, stocks);
  expect(group).toMatchObject({
    mature: [
      { id: 13, harvest: { id: 2 } },
      { id: 12, harvest: { id: 1 } },
    ],
  });
  expect(matureFormsCoverHarvests([group], harvests)).toBe(true);
  expect(matureFormsCoverHarvests([seedGrowth(seed, stocks.slice(1))], harvests)).toBe(false);
  expect(matureFormsCoverHarvests([group], [harvests[0], plantItemFixture({ id: 3 })])).toBe(false);
});

test.each([
  { tag: "CROP_TAG_NORMAL", rank: null },
  { tag: null, rank: "CROP_RANK_NORMAL" },
])("仅在未指定成熟株或收获物时优先展示普通成熟株 %o", (normal) => {
  const crop = {
    ...growth,
    matureStages: [growth.matureStages[0], { stageId: 12, ...normal }],
  };
  expect(cropGrowthStages(crop).sequence.map(({ stageItemId }) => stageItemId)).toEqual([
    11, 12, 14,
  ]);
  for (const id of [13, 2]) {
    const path = seedGrowth({ ...seed, growth: crop }, stocks, id);
    expect(path).toMatchObject({
      stages: [{ id: 11 }, { id: 13, image: "second", harvest: { id: 2 } }, { id: 14 }],
      mature: [],
    });
  }
});

test("同一收获物有多株来源时，按种子保留对应形态和当前收获物", () => {
  const shared = { ...growth.stages[1], stageItemId: 15 };
  const alternate = plantSeedFixture({
    id: 20,
    plantIds: [1, 2],
    growth: {
      ...growth,
      stages: [...growth.stages, shared],
      matureStages: [...growth.matureStages, { stageId: 15, rank: null, tag: null }],
    },
  });
  const data = plantsDataFixture({ items: [], series: [], seeds: [seed, alternate] });
  data.stocks = [...stocks, { ...stocks[0], id: 15 }];
  const detail = plantGrowth(data, 1, []);
  const stages = [{ id: 11 }, { id: 12, harvest: { id: 1 } }, { id: 14 }];
  expect(detail.seeds.map(({ id }) => id)).toEqual([10, 20]);
  expect(detail.growth).toMatchObject([
    { seed: { id: 10 }, stages, mature: [] },
    { seed: { id: 20 }, stages, mature: [{ id: 12 }, { id: 15 }] },
  ]);
});

test("普通阶段不推测收获物，单茬作物可缺少再生与枯萎配置", () => {
  const staged = plantSeedFixture({ id: 30, plantIds: [2, 1] });
  expect(seedGrowth(staged, []).stages.every((stage) => !stage.harvest)).toBe(true);
  const stages = cropGrowthStages({ ...growth, regrowthStageIds: [], witheredStageId: null });
  expect(stages.regrowth).toEqual([]);
  expect(stages.sequence.map(({ stageItemId }) => stageItemId)).toEqual([11, 13]);
});

test("阶段和收获物可反查全部种子，初生和再生共用一条关联", () => {
  const second = plantSeedFixture({
    id: 101,
    plantIds: [2],
    growth: { kind: "staged", stages: [growth.stages[2], growth.stages[0]] },
  });
  const sources = indexPlantSeeds([seed, second]);
  expect(sources.get(11)).toEqual([seed, second]);
  expect(sources.get(2)).toEqual([seed, second]);
  expect(sources.get(1)).toEqual([seed]);
  expect(sources.get(12)).toEqual([seed]);
  expect(sources.get(14)).toEqual([seed]);
});

test("再生阶段仅在编号和顺序与初始阶段完全相同时合并", () => {
  const first = growth.stages[0];
  const second = { ...first, stageItemId: 15 };
  const crop = { ...growth, initialStageIds: [11, 15], stages: [...growth.stages, second] };
  expect(cropGrowthStages({ ...crop, regrowthStageIds: [11, 15] }).regrowth).toEqual([]);
  expect(cropGrowthStages({ ...crop, regrowthStageIds: [15, 11] }).regrowth).toEqual([
    second,
    first,
  ]);
  expect(cropGrowthStages({ ...crop, regrowthStageIds: [15] }).regrowth).toEqual([second]);
});
