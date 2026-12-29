import { createGameplayTagIndex } from "@loomix/schema/gameplay-tags";
import type { Growth } from "@loomix/schema/catalog";
import { expect, test } from "vite-plus/test";
import { indexCultivation } from "@loomix/game/cultivation";
import { growthGuides } from "./guides";

const tags = createGameplayTagIndex([
  { id: 1289793810, internalName: "变异奇特果实", parentId: null, displayName: null },
  { id: 11, internalName: "颜色", parentId: 1289793810, displayName: null },
  { id: 12, internalName: "材质", parentId: 1289793810, displayName: null },
  { id: 13, internalName: "普通", parentId: null, displayName: null },
]);

test("种子和幼苗使用种植指南，成熟植株和收获物按同一配置定位变异教程", () => {
  const matureStages = ["GIANT", "ALIEN", "KING", "KING", "KING"].map((tag, i) => ({
    stageId: 20 + i,
    tag: "CROP_TAG_" + tag,
    rank: null,
  }));
  const growth: Growth = {
    kind: "crop",
    initialStageIds: [19],
    regrowthStageIds: [],
    matureStages,
    witheredStageId: null,
    harvestCount: 1,
    stages: [
      { stageItemId: 19, relatedPlantId: null },
      ...matureStages.map(({ stageId }) => ({
        stageItemId: stageId,
        relatedPlantId: stageId + 10,
      })),
    ],
  };
  const records = new Map(
    [13, 13, 13, 11, 12].map((tag, i) => [30 + i, { tagIds: [tag], drops: null }]),
  );
  const types = indexCultivation([{ id: 1, growth }], records, tags);
  expect(types.get(1)).toBe("crop");
  expect(types.get(19)).toBe("crop");
  for (const [i, guide] of [233, 235, 237, 6004, 6004].entries()) {
    const type = types.get(20 + i);
    expect(type).toBe(types.get(30 + i));
    expect(growthGuides(type ?? null)[0]?.id).toBe(guide);
  }
});

test("树、灌木、花株按实际种植结果区分，果实产出通道也可能产出竹笋", () => {
  const seeds = [1, 2, 3, 4].map((id) => ({
    id: id + 10,
    growth: { kind: "staged" as const, stages: [{ stageItemId: id, relatedPlantId: id }] },
  }));
  const types = indexCultivation(
    seeds,
    new Map([
      [1, { tagIds: [23], drops: [{ source: "fruit" as const, itemId: 5 }] }],
      [2, { tagIds: [23], drops: [{ source: "fruit" as const, itemId: 6 }] }],
      [3, { tagIds: [31], drops: null }],
      [4, { plantType: "flower" as const, tagIds: [], drops: null }],
      [5, { tagIds: [54], drops: null }],
      [6, { tagIds: [55], drops: null }],
    ]),
    tags,
  );
  expect(seeds.map((seed) => types.get(seed.id))).toEqual(["fruitTree", "tree", "shrub", "flower"]);
  expect(growthGuides(types.get(3) ?? null).map((page) => page.id)).toEqual([45]);
  expect(growthGuides("flower", true).map((page) => page.id)).toEqual([231, 45]);
  expect(growthGuides("flower").map((page) => page.id)).toEqual([231, 45, 6002, 6003]);
});
