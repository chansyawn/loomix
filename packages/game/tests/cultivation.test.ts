import { createGameplayTagIndex } from "@loomix/schema/gameplay-tags";
import { expect, test } from "vite-plus/test";
import { indexCultivation } from "../src/cultivation.ts";

test("同一个阶段关联的种植类型冲突时不按种子顺序猜测", () => {
  const records = new Map([
    [1, { tagIds: [23], fruitItemId: null }],
    [2, { tagIds: [31], fruitItemId: null }],
  ]);
  const seeds = [1, 2, 1].map((relatedPlantId, index) => ({
    id: index + 10,
    growth: { kind: "staged" as const, stages: [{ stageItemId: 5, relatedPlantId }] },
  }));
  const types = indexCultivation(seeds, records, createGameplayTagIndex([]));
  expect(types.get(5)).toBeNull();
  expect(types.get(1)).toBe("tree");
  expect(types.get(2)).toBe("shrub");
});

test("果苗变异标签不能代替果实变异标签", () => {
  const tags = createGameplayTagIndex([
    { id: 1289793810, internalName: "变异奇特果实", parentId: null, displayName: null },
    { id: 1223778064, internalName: "变异奇特果苗", parentId: null, displayName: null },
    { id: 11, internalName: "变异果实", parentId: 1289793810, displayName: null },
    { id: 12, internalName: "变异果苗", parentId: 1223778064, displayName: null },
  ]);
  const stages = [11, 12].map((id) => ({ stageItemId: id, relatedPlantId: id + 10 }));
  const types = indexCultivation(
    [
      {
        id: 1,
        growth: {
          kind: "crop",
          stages,
          initialStageIds: [11],
          regrowthStageIds: [],
          matureStages: stages.map(({ stageItemId }) => ({
            stageId: stageItemId,
            tag: "CROP_TAG_KING",
            rank: null,
          })),
          witheredStageId: null,
          harvestCount: 1,
        },
      },
    ],
    new Map([11, 12].map((id) => [id + 10, { tagIds: [id], fruitItemId: null }])),
    tags,
  );
  expect(types.get(21)).toBe("colorfulKingCrop");
  expect(types.get(22)).toBe("kingCrop");
});
