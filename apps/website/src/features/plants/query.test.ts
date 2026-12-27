import { describe, expect, it } from "vite-plus/test";
import type { PlantItem, PlantSeries } from "./model.ts";
import type { PlantSeed } from "./model";
import {
  plantItemFixture,
  plantSeedFixture,
  plantSeriesFixture,
  plantsDataFixture,
} from "./fixture";
import { filterGroups, queryPlants as queryPlantTab } from "./query";
import type { PlantsData } from "./model";
import type { View, ViewQuery } from "./search";
import { emptyQuery, missing, ungrouped } from "./search";
import { projectPlantsView } from "./data";

const queryPlants = (data: PlantsData, view: View, query: ViewQuery) =>
  queryPlantTab(projectPlantsView(data, view), query);

function item(id: number, fields: Partial<PlantItem> = {}): PlantItem {
  return plantItemFixture({
    id,
    name: `植物${id}`,
    image: null,
    description: null,
    rarity: null,
    classificationTags: [],
    originGalaxy: null,

    harvestCount: null,
    ...fields,
  });
}

function seed(
  id: number,
  fields: Partial<PlantSeed> = {},
  detail: { harvestCount?: number | null } = {},
): PlantSeed {
  const record = plantSeedFixture({
    id,
    name: `种子${id}`,
    ...fields,
  });
  return detail.harvestCount === undefined
    ? record
    : {
        ...record,
        growth: {
          ...record.growth,
          kind: "crop",
          initialStageIds: [record.growth.stages[0].stageItemId],
          regrowthStageIds: [],
          matureStages: record.growth.stages.map((stage) => ({
            stageId: stage.stageItemId,
            tag: null,
            rank: null,
          })),
          witheredStageId: null,
          harvestCount: detail.harvestCount,
        },
      };
}

const items = [
  item(1, {
    name: "星露花",
    rarity: 2,
    classificationTags: [{ value: "302", label: "花卉" }],
    originGalaxy: [
      { value: "1751027780", label: "禾夏" },
      { value: "1234", label: "星屿" },
    ],
    harvestCount: 3,
  }),
  item(2, {
    name: "甜果",
    rarity: 0,
    classificationTags: [{ value: "301", label: "作物" }],
    originGalaxy: [{ value: "1751027780", label: "禾夏" }],
    harvestCount: 1,
  }),
  item(3),
  item(4, { name: "Alpha", rarity: 2, harvestCount: 1 }),
];
const series: PlantSeries[] = [
  plantSeriesFixture({
    id: 100,
    name: "星屿花系列",
    image: null,
    description: null,
    rarity: 1,
    seriesName: null,
    plantIds: [2, 1],
  }),
  plantSeriesFixture({
    id: 101,
    name: "禾夏系列",
    image: null,
    description: null,
    rarity: 2,
    seriesName: null,
    plantIds: [1],
  }),
  plantSeriesFixture({
    id: 102,
    name: "未定系列",
    image: null,
    description: null,
    rarity: null,
    seriesName: null,
    plantIds: null,
  }),
];
const data = plantsDataFixture({ items, series });

it("图鉴页签只收录客户端明确归属的植物，补录项保留玩法标签", () => {
  const group = { value: "304", label: "采摘材料" };
  const records = plantsDataFixture({
    series: [],
    items: [
      ...[1, 2, 3, 4].map((id) => item(id, { group })),
      ...[30161, 30169, 30265, 30266, 30267, 30268].map((id) =>
        item(id, { classificationTags: id === 30161 ? [{ value: "10", label: "测试标签" }] : [] }),
      ),
    ],
  });
  expect(queryPlants(records, "items", emptyQuery()).total).toBe(10);
  expect(
    queryPlants(records, "items", { ...emptyQuery(), groups: ["304"] }).rows.map(({ id }) => id),
  ).toEqual([1, 2, 3, 4]);
  expect(queryPlants(records, "items", { ...emptyQuery(), categories: ["10"] }).total).toBe(1);
});

it("系列文档保留来自植物的筛选条件", () => {
  const full = plantsDataFixture({
    items: [item(1, { flowerColors: [{ value: "20002", label: "红" }] })],
    series,
  });
  const view = projectPlantsView(full, "series");
  expect(view).not.toHaveProperty("items");
  expect(view.facets).toEqual(filterGroups(full, "series"));
  expect(view.facets.find(({ key }) => key === "flowerColors")?.options).toContainEqual({
    value: "20002",
    label: "红",
  });
});

const seeds = [
  seed(
    10,
    {
      name: "A番茄种子",
      plantIds: [1],
    },
    { harvestCount: 3 },
  ),
  seed(
    11,
    {
      name: "B甜瓜种子",
      plantIds: [2],
    },
    { harvestCount: 1 },
  ),
  seed(12, { name: "C未知种子", plantIds: [999] }),
];
const seedData = plantsDataFixture({ items, series, seeds });
const ids = (rows: { id: number }[]) => rows.map((row) => row.id);
const search = (patch: Partial<ReturnType<typeof emptyQuery>>) =>
  queryPlants(data, "items", { ...emptyQuery(), ...patch });

describe("plant catalog", () => {
  it("植物和种子按收获茬数排序，系列按成员数量排序", () => {
    expect(ids(search({ sort: "harvestCount-asc" }).rows)).toEqual([2, 4, 1, 3]);
    expect(
      ids(queryPlants(seedData, "seeds", { ...emptyQuery(), sort: "harvestCount-asc" }).rows),
    ).toEqual([11, 10, 12]);
    expect(ids(queryPlants(data, "series", { ...emptyQuery(), sort: "members-asc" }).rows)).toEqual(
      [101, 100, 102],
    );
  });

  it("returns original order and searches plant and series names", () => {
    expect(ids(queryPlants(data, "items", emptyQuery()).rows)).toEqual(ids(items));
    expect(ids(queryPlants(data, "series", emptyQuery()).rows)).toEqual(ids(series));
    expect(ids(search({ q: " 花 " }).rows)).toEqual([1]);
    expect(ids(search({ q: "ALPHA" }).rows)).toEqual([4]);
    expect(ids(queryPlants(data, "series", { ...emptyQuery(), q: "禾夏" }).rows)).toEqual([101]);
    expect(search({ q: "不存在" }).total).toBe(0);
    expect(
      queryPlants(plantsDataFixture({ items: [], series: [] }), "items", emptyQuery()).total,
    ).toBe(0);
  });

  it("combines facets with AND and multiple selected values with OR", () => {
    expect(
      ids(search({ categories: ["302", "301"], galaxies: ["1234"], rarities: ["2"] }).rows),
    ).toEqual([1]);
    expect(ids(search({ galaxies: ["1751027780"] }).rows)).toEqual([1, 2]);
  });

  it("系列归属不完整时忽略未开放的筛选值，保留有效系列", () => {
    expect(ids(search({ series: ["100", "101"] }).rows)).toEqual([1, 2]);
    const invalid = search({ series: [ungrouped, "102", "999"] });
    expect(invalid.query.series).toEqual([]);
    expect(ids(invalid.rows)).toEqual(ids(items));
    expect(search({ series: ["999", "101"] }).query.series).toEqual(["101"]);
    const groups = filterGroups(data).find((group) => group.key === "series")?.options;
    expect(groups).not.toContainEqual({ value: "102", label: "未定系列" });
    expect(groups).not.toContainEqual({ value: ungrouped, label: "未归入系列" });
  });

  it("filters missing fields and known harvest counts", () => {
    expect(ids(search({ categories: [missing], galaxies: [missing] }).rows)).toEqual([3, 4]);
    expect(ids(search({ harvestCounts: ["1"] }).rows)).toEqual([2, 4]);
    expect(ids(search({ harvestCounts: [missing] }).rows)).toEqual([3]);
    const groups = filterGroups(data);
    expect(groups.find((group) => group.key === "galaxies")?.options).toContainEqual({
      value: "1234",
      label: "星屿",
    });
    expect(groups.find((group) => group.key === "harvestCounts")?.options).toContainEqual({
      value: missing,
      label: "未提供",
    });
  });

  it("sorts by name and rarity with missing values last without mutating input", () => {
    expect(ids(search({ sort: "rarity-desc" }).rows)).toEqual([1, 4, 2, 3]);
    expect(ids(search({ sort: "rarity-asc" }).rows)).toEqual([2, 1, 4, 3]);
    expect(ids(search({ sort: "name-asc" }).rows)).toEqual([2, 1, 3, 4]);
    expect(ids(items)).toEqual([1, 2, 3, 4]);
  });

  it("filters flower colors in item and series views", () => {
    const flower = item(5, {
      name: "白百合",
      flowerColors: [{ value: "20024", label: "白色" }],
    });
    const flowerSeries = plantSeriesFixture({
      id: 105,
      name: "百合",
      plantIds: [5],
      summary: flower.summary,
    });
    const entries = plantsDataFixture({
      items: [...items, flower],
      series: [...series, flowerSeries],
    });
    const query = { ...emptyQuery(), flowerColors: ["20024"] };
    expect(ids(queryPlants(entries, "items", query).rows)).toEqual([5]);
    expect(ids(queryPlants(entries, "series", query).rows)).toEqual([105]);
    const withoutColor = queryPlants(entries, "items", { ...query, flowerColors: ["20002"] });
    expect(withoutColor.query.flowerColors).toEqual([]);
    expect(withoutColor.total).toBe(entries.items.length);
    const empty = queryPlants(entries, "items", { ...query, q: "甜果" });
    expect(empty.total).toBe(0);
    expect(empty.query.flowerColors).toEqual(["20024"]);
    const groups = filterGroups(entries);
    expect(groups.find((group) => group.key === "flowerColors")?.options).toContainEqual({
      value: "20024",
      label: "白色",
    });
  });
});

it("种子、植株和树木使用自身负荷排序，收获物列表不继承植株负荷", () => {
  const harvest = item(1);
  const plants = plantsDataFixture({
    items: [harvest, item(2, { areaLoad: 375 }), item(3, { areaLoad: 200 })],
    seeds: [seed(4, { areaLoad: 375 }), seed(5, { areaLoad: 75 })],
    series: [],
  });
  plants.stocks = [
    { ...item(6), stockCategory: "cropPlant", areaLoad: 200, harvest },
    { ...item(7), stockCategory: "growthStage", areaLoad: 75 },
  ];
  const query = { ...emptyQuery(), sort: "areaLoad-asc" as const };
  expect(ids(queryPlants(plants, "items", query).rows)).toEqual([3, 2, 1]);
  expect(ids(queryPlants(plants, "seeds", query).rows)).toEqual([5, 4]);
  expect(ids(queryPlants(plants, "stocks", query).rows)).toEqual([7, 6]);
});

it("植株可按收获物名称和别名检索，主体与收获物同时命中只统计一次", () => {
  const harvest = item(1, { name: "Пшеница", aliases: ["小麦"] });
  const plants = plantsDataFixture({ items: [harvest], series: [] });
  plants.stocks = [
    { ...item(2, { name: "Куст пшеницы" }), stockCategory: "cropPlant", areaLoad: 200, harvest },
    { ...item(3, { name: "幼苗" }), stockCategory: "growthStage", areaLoad: 75 },
  ];
  const stocks = projectPlantsView(plants, "stocks");
  for (const q of ["Пшеница", "小麦", "пшениц", "Куст"]) {
    const result = queryPlantTab(stocks, { ...emptyQuery(), q });
    expect(ids(result.rows)).toEqual([2]);
    expect(result.total).toBe(1);
    expect(result.groups[0]?.options.find(({ value }) => value === "cropPlant")?.count).toBe(1);
  }
  expect(
    queryPlantTab(stocks, { ...emptyQuery(), q: "小麦", categories: ["growthStage"] }).total,
  ).toBe(0);
});

describe("seed catalog", () => {
  const querySeeds = (patch: Partial<ReturnType<typeof emptyQuery>>) =>
    queryPlants(seedData, "seeds", { ...emptyQuery(), ...patch });

  it("searches, sorts and preserves the original seed collection", () => {
    expect(ids(querySeeds({}).rows)).toEqual(ids(seeds));
    expect(ids(querySeeds({ q: "番茄" }).rows)).toEqual([10]);
    expect(ids(querySeeds({ q: "种子" }).rows)).toEqual([10, 11, 12]);
    expect(ids(querySeeds({ sort: "name-asc" }).rows)).toEqual([10, 11, 12]);
    expect(ids(seeds)).toEqual([10, 11, 12]);
  });

  it("combines harvest count and series filters", () => {
    expect(ids(querySeeds({ series: ["100", "101"], harvestCounts: ["3"] }).rows)).toEqual([10]);
    expect(ids(querySeeds({ series: ["100", "101"] }).rows)).toEqual([10, 11]);
    expect(querySeeds({ harvestCounts: ["__missing"] }).total).toBe(1);
  });

  it("filters seeds without confirmed series and builds seed-specific facets", () => {
    const complete = plantsDataFixture({
      items,
      series: series.filter((group) => group.plantIds !== null),
      seeds,
    });
    expect(
      ids(queryPlants(complete, "seeds", { ...emptyQuery(), series: ["__ungrouped"] }).rows),
    ).toEqual([12]);
    const groups = filterGroups(complete, "seeds");
    expect(groups.map((group) => group.key)).toEqual(["harvestCounts", "series"]);
    expect(groups.find((group) => group.key === "series")?.options).toContainEqual({
      value: "100",
      label: "星屿花系列",
    });
  });
});
