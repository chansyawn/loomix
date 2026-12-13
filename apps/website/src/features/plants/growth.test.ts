import { expect, test } from "vite-plus/test";
import { cropGrowthStages, indexStageSeeds, plantMatureForms } from "./growth";
import { plantSeedFixture } from "./fixture";
import type { PlantGrowth } from "./model";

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
    { stageItemId: 13, rarity: null, name: "成熟", image: "second", relatedPlantId: 1 },
    { stageItemId: 14, rarity: null, name: "枯萎", image: null, relatedPlantId: null },
  ],
};

test("成长阶段串起苗期、代表成熟株和枯萎株，成熟形态列表保留配置顺序", () => {
  const stages = cropGrowthStages(growth);
  expect(stages.sequence.map(({ stageItemId }) => stageItemId)).toEqual([11, 13, 14]);
  expect(stages.mature.map(({ stageItemId }) => stageItemId)).toEqual([13, 12]);
  expect(stages.regrowth).toBe("repeat-initial");
  const seed = plantSeedFixture({ id: 10, growth });
  expect(plantMatureForms([seed], 1, []).map(({ stage }) => stage.image)).toEqual([
    "second",
    "first",
  ]);
});

test.each([
  { tag: "CROP_TAG_NORMAL", rank: null },
  { tag: null, rank: "CROP_RANK_NORMAL" },
])("优先使用普通成熟株作为代表形态 %o", (normal) => {
  const stages = cropGrowthStages({
    ...growth,
    matureStages: [growth.matureStages[0], { stageId: 12, ...normal }],
  });
  expect(stages.sequence.map(({ stageItemId }) => stageItemId)).toEqual([11, 12, 14]);
});

test("保留全部种子来源，过滤其他产物、非成熟阶段和缺失阶段", () => {
  const first = plantSeedFixture({
    id: 10,
    growth: {
      ...growth,
      matureStages: [
        ...growth.matureStages,
        growth.matureStages[0],
        { stageId: 99, tag: null, rank: null },
      ],
    },
  });
  const second = plantSeedFixture({
    id: 20,
    growth: {
      ...growth,
      stages: growth.stages.map((stage) =>
        stage.stageItemId === 12 ? { ...stage, relatedPlantId: 2 } : stage,
      ),
    },
  });
  const forms = plantMatureForms([first, second], 1, []);
  expect(
    forms.map(({ stage, seeds }) => [stage.stageItemId, seeds.map((seed) => seed.id)]),
  ).toEqual([
    [13, [10, 20]],
    [12, [10]],
  ]);
  expect(plantMatureForms([first], 2, [])).toEqual([]);
});

test("仅省略与来源植株编号、名称和图片均相同的形态，保留同编号的变体", () => {
  const stock = { id: 12, name: "番茄株", image: "tomato" };
  const stage = {
    stageItemId: stock.id,
    rarity: null,
    name: stock.name,
    image: stock.image,
    relatedPlantId: 1,
  };
  const variants = [stage, { ...stage, name: "变种" }, { ...stage, image: "other" }];
  const seeds = variants.map((variant, index) =>
    plantSeedFixture({
      id: 20 + index,
      growth: { ...growth, stages: [variant] },
    }),
  );
  expect(plantMatureForms(seeds, 1, [stock]).map((form) => form.stage)).toEqual(variants.slice(1));
});

test("普通阶段不推测成熟状态，单茬作物可缺少再生与枯萎配置", () => {
  const seed = plantSeedFixture({ id: 30, plantIds: [2, 1] });
  expect(plantMatureForms([seed], 1, [])).toEqual([]);
  const stages = cropGrowthStages({ ...growth, regrowthStageIds: [], witheredStageId: null });
  expect(stages.regrowth).toEqual([]);
  expect(stages.sequence.map(({ stageItemId }) => stageItemId)).toEqual([11, 13]);
});

test("每个阶段可反查全部关联种子，同一作物的初生和再生共用一条关联", () => {
  const first = plantSeedFixture({ id: 100, growth });
  const second = plantSeedFixture({
    id: 101,
    growth: { kind: "staged", stages: [growth.stages[2]!, growth.stages[0]!] },
  });
  const sources = indexStageSeeds([first, second]);
  expect(sources.get(11)).toEqual([
    { id: first.id, name: first.name, image: first.image, rarity: first.rarity },
    { id: second.id, name: second.name, image: second.image, rarity: second.rarity },
  ]);
  expect(sources.get(12)).toMatchObject([{ id: first.id }]);
  expect(sources.get(14)).toMatchObject([{ id: first.id }]);
});

test("再生阶段仅在编号和顺序与初始阶段完全相同时合并", () => {
  const first = growth.stages[0];
  const second = { ...first, stageItemId: 15 };
  const crop = { ...growth, initialStageIds: [11, 15], stages: [...growth.stages, second] };
  expect(cropGrowthStages({ ...crop, regrowthStageIds: [11, 15] }).regrowth).toBe("repeat-initial");
  expect(cropGrowthStages({ ...crop, regrowthStageIds: [15, 11] }).regrowth).toEqual([
    second,
    first,
  ]);
  expect(cropGrowthStages({ ...crop, regrowthStageIds: [15] }).regrowth).toEqual([second]);
});
