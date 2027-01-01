import { entryOverview } from "./entry-overview";
import { expect, test } from "vite-plus/test";
import { catalogFixture, imageIndexFixture } from "../data/fixture";
import { omnidexDetailFixture } from "../data/fixture";
import { omnidexEntryDetail } from "./model";
import { omnidexDetailImageAspect } from "../category";

test("印花组、露卡果实与横向集合使用宽幅封面，路面保留方形主图", () => {
  expect(omnidexDetailImageAspect({ kind: "decalGroupUnlock" })).toBe("aspect-2/1");
  expect(omnidexDetailImageAspect({ kind: "lucaFruit" })).toBe("aspect-2/1");
  expect(omnidexDetailImageAspect({ kind: "roadUnlock" })).toBe("aspect-square");
  expect(omnidexDetailImageAspect({})).toBe("aspect-square");
  for (const memberKind of ["plant", "clothing"] as const)
    expect(omnidexDetailImageAspect({ memberKind })).toBe("aspect-square");
  for (const memberKind of ["furniture", "dish", "creature"] as const)
    expect(omnidexDetailImageAspect({ memberKind })).toBe("aspect-2/1");
});

function detailGroups(...records: object[]) {
  const { catalog, gameplayTags } = catalogFixture({}, records);
  const data = omnidexDetailFixture(catalog, imageIndexFixture(catalog), gameplayTags);
  return (id: number) =>
    omnidexEntryDetail(data, id).memberRelations.groups.map((group) => ({
      label: group.title,
      ids: group.items.map((entry) => entry.id),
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
    { label: "同套组 · 甲", ids: [3, 2] },
    { label: "同套组 · 乙", ids: [4, 2] },
  ]);
  expect(groups(2)).toEqual([
    { label: "同套组 · 甲", ids: [3, 1] },
    { label: "同套组 · 乙", ids: [4, 1] },
  ]);
  expect(groups(101)).toEqual([]);
  expect(groups(103)).toEqual([]);
  expect(groups(104)).toEqual([]);
});

test.each([
  ["furniture", "同套组"],
  ["clothing", "同套装"],
  ["plant", "同系列"],
  ["creature", "同系列"],
  ["dish", "同系列"],
])("%s 的成员页展示其他成员，集合页不重复生成成员章节", (kind, groupLabel) => {
  const ids = Array.from({ length: 24 }, (_, index) => 24 - index);
  const groups = detailGroups(...ids.map((id) => ({ id, name: `成员${id}`, kind })), {
    id: 100,
    name: "甲",
    memberKind: kind,
    memberIds: ids,
  });
  const label = `${groupLabel} · 甲`;
  expect(groups(100)).toEqual([]);
  for (const id of ids)
    expect(groups(id)).toEqual([{ label, ids: ids.filter((other) => other !== id) }]);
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
    { label: "同一友邻的其他服饰", ids: [4] },
    { label: "玩家款所属套装 · 耕种", ids: [2] },
  ]);
  expect(groups(4)).toEqual([{ label: "同一友邻的其他服饰", ids: [3] }]);
  expect(groups(5)).toEqual([]);
});

test("多个同款服饰也只在概览展示", () => {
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
  expect(groups(1)).toEqual([]);
  for (const id of outfitIds) expect(groups(id)).toEqual([]);
});

test("植物系列只含正式成员，每个花色只关联自己的种子与花株", () => {
  const groups = detailGroups(
    { id: 1, name: "白花", kind: "plant" },
    { id: 2, name: "紫花", kind: "plant" },
    {
      id: 3,
      name: "白花株",
      kind: "flowerPlant",
      harvestItemId: 1,
      seedlingItemId: 5,
      budItemId: 7,
    },
    {
      id: 4,
      name: "紫花株",
      kind: "flowerPlant",
      harvestItemId: 2,
      seedlingItemId: 8,
      budItemId: 9,
    },
    { id: 5, name: "花苗", kind: "growthStage" },
    { id: 7, name: "白花苞", kind: "growthStage" },
    { id: 8, name: "紫花苗", kind: "growthStage" },
    { id: 9, name: "紫花苞", kind: "growthStage" },
    {
      id: 6,
      name: "白花种子",
      kind: "seed",
      growth: {
        kind: "staged",
        stages: [
          { stageItemId: 5, relatedPlantId: null },
          { stageItemId: 7, relatedPlantId: null },
          { stageItemId: 3, relatedPlantId: 1 },
        ],
      },
    },
    { id: 100, name: "花", memberKind: "plant", memberIds: [2, 1] },
  );
  expect(groups(1)).toEqual([{ label: "同系列 · 花", ids: [2] }]);
  for (const id of [100, 3, 4, 5, 6, 7, 8, 9]) expect(groups(id)).toEqual([]);
});

test("同种子的其他收获物排除已展示的系列成员和非收获阶段", () => {
  const ids = [1, 2, 3];
  const groups = detailGroups(
    ...ids.map((id) => ({ id, name: `作物${id}`, kind: "plant" })),
    ...ids.map((id) => ({
      id: id + 10,
      name: `作物株${id}`,
      kind: "cropPlant",
      harvestItemId: id,
    })),
    {
      id: 20,
      name: "作物种子",
      kind: "seed",
      growth: {
        kind: "staged",
        stages: ids.map((id) => ({ stageItemId: id + 10, relatedPlantId: id })),
      },
    },
    { id: 100, name: "作物", memberKind: "plant", memberIds: [1, 2] },
  );
  expect(groups(1)).toEqual([
    { label: "同系列 · 作物", ids: [2] },
    { label: "可收获 · 作物种子", ids: [3] },
  ]);
  expect(groups(20)).toEqual([]);
});

test("共享采摘产物可回到每棵来源树和树种，排除砍伐及仅供引用的掉落", () => {
  const trees = [
    [1, 4],
    [2, 4],
    [8, 6],
    [9, 7],
  ].map(([id, fruitItemId]) => ({
    id,
    name: `树${id}`,
    kind: "plant",
    fruitItemId,
  }));
  const { catalog, gameplayTags } = catalogFixture({}, [
    ...trees,
    {
      id: 3,
      name: "树种",
      kind: "seed",
      growth: {
        kind: "staged",
        stages: [1, 8, 9].map((id) => ({ stageItemId: id, relatedPlantId: id })),
      },
    },
    { id: 4, name: "果", kind: "plant" },
    { id: 5, name: "碎木", kind: "material" },
    { id: 6, name: "引用果", kind: "reference" },
    { id: 7, name: "另一种果", kind: "material" },
  ]);
  catalog.gathering.push({
    id: "felling:1",
    activity: "felling",
    itemId: 1,
    gatherCount: 3,
    rewards: [{ itemId: 5, quantity: 1, weight: 630 }],
  });
  const data = omnidexDetailFixture(catalog, imageIndexFixture(catalog), gameplayTags);
  const detail = (id: number) => omnidexEntryDetail(data, id);
  expect(detail(1).memberRelations.groups).toEqual([]);
  expect(detail(3).memberRelations.groups).toMatchObject([{ items: [{ id: 4 }, { id: 7 }] }]);
  expect(detail(4).memberRelations.groups).toEqual([]);
  expect(detail(4).detail).toMatchObject({ sourceTrees: [{ id: 1 }, { id: 2 }] });
  expect(detail(4).memberRelations.sourceSeeds).toMatchObject([{ id: 3 }]);
  expect(detail(5).memberRelations.sourceSeeds).toEqual([]);
});

test("概览与关联成员使用同一套集合归属，只列已知成员", () => {
  const { catalog, gameplayTags } = catalogFixture({}, [
    { id: 1, kind: "furniture", name: "家具" },
    { id: 2, kind: "furniture", name: "同组家具" },
    { id: 101, memberKind: "furniture", name: "已知", memberIds: [1, 2] },
    { id: 102, memberKind: "furniture", name: "未知", memberIds: null },
    { id: 103, memberKind: "furniture", name: "空组", memberIds: [] },
  ]);
  const data = omnidexDetailFixture(catalog, imageIndexFixture(catalog), gameplayTags);
  const row = data.index.byId.get(1)!;
  expect(entryOverview(data, row)).toMatchObject({
    memberships: [{ id: 101 }],
  });
  expect(data.memberRelations(row).groups).toMatchObject([
    { id: "collection-101", items: [{ id: 2 }] },
  ]);
});
