import { expect, test } from "vite-plus/test";
import { catalogFixture, imageIndexFixture } from "../data/fixture";
import { omnidexDetailFixture } from "../data/fixture";
import { omnidexEntryDetail } from "./omnidex-entry-detail";

function detailGroups(...records: object[]) {
  const { catalog, gameplayTags } = catalogFixture({}, records);
  const data = omnidexDetailFixture(catalog, imageIndexFixture(catalog), gameplayTags);
  return (id: number) =>
    omnidexEntryDetail(data, id).navigation.map((group) => ({
      label: group.label,
      ids: group.entries.map((entry) => entry.id),
    }));
}

test("每个所属集合都按目录顺序展示成员，共享成员在各组中分别可见", () => {
  const groups = detailGroups(
    ...[1, 2, 3, 4].map((id) => ({ id, name: `家具${id}`, kind: "furniture" })),
    { id: 101, name: "甲", memberKind: "furniture", memberIds: [3, 1, 2] },
    { id: 100, name: "乙", memberKind: "furniture", memberIds: [4, 2, 1] },
    { id: 102, name: "丙", memberKind: "furniture", memberIds: [2] },
    { id: 103, name: "未知", memberKind: "furniture", memberIds: null },
    { id: 104, name: "空组", memberKind: "furniture", memberIds: [] },
  );
  expect(groups(1)).toEqual([
    { label: "同套组 · 甲", ids: [101, 3, 2] },
    { label: "同套组 · 乙", ids: [100, 4, 2] },
  ]);
  expect(groups(2)).toEqual([
    { label: "同套组 · 甲", ids: [101, 3, 1] },
    { label: "同套组 · 乙", ids: [100, 4, 1] },
    { label: "同套组 · 丙", ids: [102] },
  ]);
  expect(groups(101)).toEqual([{ label: "同套组 · 甲", ids: [3, 1, 2] }]);
  expect(groups(103)).toEqual([]);
  expect(groups(104)).toEqual([]);
});

test.each([
  ["furniture", "同套组"],
  ["clothing", "同套装"],
  ["plant", "同系列"],
  ["creature", "同系列"],
  ["dish", "同系列"],
])("%s 的大集合在概览和每个成员页都列出所有可切换目标", (kind, groupLabel) => {
  const ids = Array.from({ length: 24 }, (_, index) => 24 - index);
  const groups = detailGroups(...ids.map((id) => ({ id, name: `成员${id}`, kind })), {
    id: 100,
    name: "甲",
    memberKind: kind,
    memberIds: ids,
  });
  const label = `${groupLabel} · 甲`;
  expect(groups(100)).toEqual([{ label, ids }]);
  for (const id of ids)
    expect(groups(id)).toEqual([{ label, ids: [100, ...ids.filter((other) => other !== id)] }]);
});

test("友邻款可同时切换同款、同一友邻的其他服饰和玩家款所属套装", () => {
  const groups = detailGroups(
    { id: 1, name: "帽", kind: "clothing" },
    { id: 2, name: "衫", kind: "clothing" },
    { id: 3, name: "帽", kind: "neighborOutfit", neighborId: 10, playerItemId: 1 },
    { id: 4, name: "鞋", kind: "neighborOutfit", neighborId: 10 },
    { id: 5, name: "另一顶帽", kind: "neighborOutfit", neighborId: 11 },
    { id: 100, name: "耕种", memberKind: "clothing", memberIds: [1, 2] },
  );
  expect(groups(3)).toEqual([
    { label: "同款服饰", ids: [1] },
    { label: "同一友邻的其他服饰", ids: [4] },
    { label: "玩家款所属套装 · 耕种", ids: [100, 1, 2] },
  ]);
  expect(groups(4)).toEqual([{ label: "同一友邻的其他服饰", ids: [3] }]);
  expect(groups(5)).toEqual([]);
});

test("玩家款列出全部同款友邻服饰，每件友邻款都能切回玩家款", () => {
  const outfitIds = Array.from({ length: 13 }, (_, index) => index + 2);
  const groups = detailGroups(
    { id: 1, name: "帽", kind: "clothing" },
    ...outfitIds.map((id) => ({
      id,
      name: `帽${id}`,
      kind: "neighborOutfit",
      playerItemId: 1,
    })),
  );
  expect(groups(1)).toEqual([{ label: "同款服饰", ids: outfitIds }]);
  for (const id of outfitIds) expect(groups(id)).toEqual([{ label: "同款服饰", ids: [1] }]);
});

test("植物系列只含正式成员，每个花色只关联自己的种子与花株", () => {
  const groups = detailGroups(
    { id: 1, name: "白花", kind: "plant" },
    { id: 2, name: "紫花", kind: "plant" },
    { id: 3, name: "白花株", kind: "flowerPlant", harvestItemId: 1 },
    { id: 4, name: "紫花株", kind: "flowerPlant", harvestItemId: 2 },
    { id: 5, name: "花苗", kind: "growthStage" },
    {
      id: 6,
      name: "白花种子",
      kind: "seed",
      growth: {
        kind: "staged",
        stages: [
          { stageItemId: 5, relatedPlantId: null },
          { stageItemId: 3, relatedPlantId: 1 },
        ],
      },
    },
    { id: 100, name: "花", memberKind: "plant", memberIds: [2, 1] },
  );
  expect(groups(1)).toEqual([
    { label: "种植与收获", ids: [6, 3] },
    { label: "同系列 · 花", ids: [100, 2] },
  ]);
  expect(groups(100)).toEqual([{ label: "同系列 · 花", ids: [2, 1] }]);
  expect(groups(3)).toEqual([{ label: "种植与收获", ids: [1, 6] }]);
  expect(groups(4)).toEqual([{ label: "种植与收获", ids: [2] }]);
  expect(groups(5)).toEqual([{ label: "种植与收获", ids: [6] }]);
  expect(groups(6)).toEqual([{ label: "种植与收获", ids: [1] }]);
});

test("共享采摘产物可回到每棵来源树和树种，排除砍伐及仅供引用的掉落", () => {
  const trees = [1, 2].map((id) => ({
    id,
    name: `树${id}`,
    kind: "plant",
    drops: [
      { source: "fruit", itemId: 4 },
      { source: "felling", itemId: 5 },
      { source: "fruit", itemId: 6 },
    ],
  }));
  const groups = detailGroups(
    ...trees,
    {
      id: 3,
      name: "树种",
      kind: "seed",
      growth: { kind: "staged", stages: [{ stageItemId: 1, relatedPlantId: 1 }] },
    },
    { id: 4, name: "果", kind: "plant" },
    { id: 5, name: "碎木", kind: "material" },
    { id: 6, name: "引用果", kind: "reference" },
  );
  expect(groups(1)).toEqual([{ label: "种植与收获", ids: [3, 4] }]);
  expect(groups(3)).toEqual([{ label: "种植与收获", ids: [1, 4] }]);
  expect(groups(4)).toEqual([{ label: "种植与收获", ids: [1, 3, 2] }]);
  expect(groups(5)).toEqual([]);
});
