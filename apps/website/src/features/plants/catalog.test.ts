import { createGameplayTagIndex } from "@loomix/schema/gameplay-tags";
import { expect, test } from "vite-plus/test";
import {
  addFixtureRecords,
  imageIndexFixture,
  catalogFixture,
} from "@/features/omnidex/data/fixture";
import { projectFixtureOmnidex } from "@/features/omnidex/data/fixture";
import { plantsDetail } from "./detail";
import { filterGroups, queryPlants as queryPlantTab } from "./query";
import { projectPlantsView, type PlantsData } from "./data";
import type { View, ViewQuery } from "./search";
import { emptyQuery } from "./search";
import {
  plantItemFixture,
  plantSeedFixture,
  plantSeriesFixture,
  plantsDataFixture,
} from "./fixture";

const queryPlants = (data: PlantsData, view: View, query: ViewQuery) =>
  queryPlantTab(projectPlantsView(data, view), query);

test("按植株自身身份检索种子链内作物和链外花株", () => {
  const { catalog, gameplayTags } = catalogFixture(
    {
      plants: plantsDataFixture({
        items: [
          plantItemFixture({ id: 1, name: "番茄", plantType: "crop" }),
          plantItemFixture({ id: 2, name: "灿黄百合", plantType: "flower" }),
        ],
        seeds: [plantSeedFixture({ plantIds: [1] })],
        series: [],
      }),
    },
    [
      { id: 1001, kind: "cropPlant", name: "番茄株", harvestItemId: 1, rarity: 0 },
      {
        id: 56000,
        kind: "flowerPlant",
        name: "灿黄百合株",
        harvestItemId: 2,
        rarity: 3,
        seedlingItemId: 56600,
        budItemId: 56400,
      },
      { id: 56600, kind: "growthStage", name: "灿黄百合花苗", rarity: 1 },
      { id: 56400, kind: "growthStage", name: "灿黄百合花苞", rarity: 2 },
    ],
  );
  const { plants } = projectFixtureOmnidex(
    catalog,
    imageIndexFixture(catalog),
    createGameplayTagIndex(gameplayTags.tags),
  );
  expect(plants.seeds[0].growth.stages).toMatchObject([
    { stageItemId: 1001, relatedPlantId: 1, name: "番茄株" },
  ]);
  expect(plants.items.map((item) => item.id)).toEqual([1, 2]);
  expect(plants.stocks).toMatchObject([
    { id: 1001, harvest: { id: 1 } },
    { id: 56000, harvest: { id: 2 } },
    { id: 56600, stockCategory: "growthStage" },
    { id: 56400, stockCategory: "growthStage" },
  ]);
  const rows = (patch: Partial<ReturnType<typeof emptyQuery>>) =>
    queryPlants(plants, "stocks", { ...emptyQuery(), ...patch }).rows.map((row) => row.id);
  expect(rows({})).toEqual([1001, 56000, 56600, 56400]);
  expect(rows({ q: "百合花苗" })).toEqual([56600]);
  expect(rows({ q: "百合花苞" })).toEqual([56400]);
  expect(rows({ categories: ["cropPlant"] })).toEqual([1001]);
  expect(rows({ categories: ["flowerPlant"] })).toEqual([56000]);
  for (const q of ["百合株", "canhuangbaihezhu"]) expect(rows({ q })).toEqual([56000]);
  expect(rows({ q: "灿黄", categories: ["cropPlant"] })).toEqual([]);
  expect(rows({ sort: "rarity-asc" })).toEqual([1001, 56600, 56400, 56000]);
  expect(rows({ sort: "rarity-desc" })).toEqual([56000, 56400, 56600, 1001]);
  expect(rows({ sort: "name-asc" })).toEqual([56400, 56600, 56000, 1001]);
});

test("有种子配置的花卉在花苗、花苞、花株和收获物详情只展示一次有序阶段", () => {
  const { catalog, gameplayTags } = catalogFixture({}, [
    { id: 1, kind: "plant", plantType: "flower", name: "白百合" },
    { id: 2, kind: "growthStage", name: "白百合花苗" },
    { id: 3, kind: "growthStage", name: "白百合花苞" },
    {
      id: 4,
      kind: "flowerPlant",
      name: "白百合株",
      harvestItemId: 1,
      seedlingItemId: 2,
      budItemId: 3,
    },
    {
      id: 5,
      kind: "seed",
      name: "白百合种子",
      growth: {
        kind: "staged",
        stages: [
          { stageItemId: 2, relatedPlantId: null },
          { stageItemId: 3, relatedPlantId: null },
          { stageItemId: 4, relatedPlantId: 1 },
        ],
      },
    },
  ]);
  const { plants } = projectFixtureOmnidex(
    catalog,
    imageIndexFixture(catalog),
    createGameplayTagIndex(gameplayTags.tags),
  );
  for (const id of [1, 2, 3, 4]) {
    expect(plantsDetail(plants, id === 1 ? "items" : "stocks", id)).toMatchObject({
      seeds: [{ id: 5 }],
      growth: [{ kind: "sequence", stages: [{ id: 2 }, { id: 3 }, { id: 4, harvest: { id: 1 } }] }],
    });
  }
});

test("植株分类可检索同名成长阶段，按物品编号区分并关联种子", () => {
  const stages = [50161, 50162].map((id) => ({
    stageItemId: id,
    rarity: null,
    name: "番茄苗",
    image: null,
    relatedPlantId: null,
  }));
  const growth = { kind: "staged" as const, stages };
  const { catalog, gameplayTags } = catalogFixture({
    plants: plantsDataFixture({
      items: [],
      series: [],
      seeds: [plantSeedFixture({ id: 20, growth }), plantSeedFixture({ id: 21, growth })],
    }),
  });
  const { plants } = projectFixtureOmnidex(
    catalog,
    imageIndexFixture(catalog),
    createGameplayTagIndex(gameplayTags.tags),
  );
  expect(filterGroups(plants, "stocks")[0].options).toEqual([
    { label: "成长阶段", value: "growthStage" },
  ]);
  const query = { ...emptyQuery(), categories: ["growthStage"], q: "fanqiemiao" };
  expect(queryPlants(plants, "stocks", query).rows.map((row) => row.id)).toEqual([50161, 50162]);
  const absent = queryPlants(plants, "stocks", { ...query, categories: ["cropPlant"] });
  expect(absent.query.categories).toEqual([]);
  expect(absent.total).toBe(2);
  const detail = plantsDetail(plants, "stocks", 50162);
  expect(detail).toMatchObject({
    kind: "growthStage",
    record: { id: 50162, stockCategory: "growthStage" },
    seeds: [{ id: 20 }, { id: 21 }],
  });
  expect(detail.record).not.toHaveProperty("harvest");
});

test("植物视图保留种子和单品关联，共享食材使用物品自身身份", () => {
  const { catalog, gameplayTags } = catalogFixture({
    plants: plantsDataFixture({
      items: [
        plantItemFixture({ id: 1, plantType: "crop" }),
        plantItemFixture({ id: 2, plantType: "flower" }),
      ],
      series: [
        plantSeriesFixture({ id: 10, plantIds: [1] }),
        plantSeriesFixture({ id: 20, plantIds: [2] }),
      ],
      seeds: [plantSeedFixture({ id: 30, plantIds: [1] })],
    }),
  });
  const view = projectFixtureOmnidex(
    catalog,
    imageIndexFixture(catalog),
    createGameplayTagIndex(gameplayTags.tags),
  );
  expect(view.plants.items.map((item) => item.id)).toEqual([1, 2]);
  expect(view.plants.seeds[0]).toMatchObject({ id: 30, plantIds: [1] });
  expect(view.plants.series[0].summary.seeds.map((seed) => seed.id)).toEqual([30]);
  expect(view.ingredientItemsById.get(1)).toMatchObject({ id: 1, omnidexCategory: "plants" });
});

test("summarizes structured origins without parsing punctuation in localized labels", () => {
  const { catalog, gameplayTags } = catalogFixture({
    plants: plantsDataFixture({
      items: [plantItemFixture({ id: 1, name: "植物", plantType: "crop" })],
      series: [plantSeriesFixture({ id: 2, plantIds: [1] })],
    }),
  });
  const plant = catalog.items[0]!;
  if (plant.kind !== "plant") throw new Error("Expected plant");
  const rootId = 1000;
  gameplayTags.tags.push(
    { id: rootId, internalName: "产区分类", displayName: null, parentId: null },
    {
      id: 1001,
      internalName: "禾夏，星系",
      displayName: "禾夏，星系",
      parentId: rootId,
    },
    { id: 1002, internalName: "帕沙", displayName: "帕沙", parentId: rootId },
  );
  plant.tagIds = [1001, 1002];
  const data = projectFixtureOmnidex(
    catalog,
    imageIndexFixture(catalog),
    createGameplayTagIndex(gameplayTags.tags),
  ).plants;
  expect(data.series[0].summary.galaxies).toEqual([
    { value: "1001", label: "禾夏，星系" },
    { value: "1002", label: "帕沙" },
  ]);
});
test("derives every seed for a plant from stage references without duplicate product fields", () => {
  const { catalog, gameplayTags } = catalogFixture({
    plants: plantsDataFixture({
      items: [plantItemFixture({ id: 1 })],
      series: [],
      seeds: [plantSeedFixture({ id: 10 }), plantSeedFixture({ id: 11 })],
    }),
  });
  const data = projectFixtureOmnidex(
    catalog,
    imageIndexFixture(catalog),
    createGameplayTagIndex(gameplayTags.tags),
  ).plants;
  expect(data.items[0].summary.seeds.map((seed) => seed.id)).toEqual([10, 11]);
  expect(data.seedsByPlantId.get(1)?.map((seed) => seed.id)).toEqual([10, 11]);
  expect(data.seeds[0].growth.kind).toBe("staged");
  expect(catalog.items.find((item) => item.kind === "seed")).not.toHaveProperty("productIds");
});

test("掉落保留正式果实和来源树种，省略仅供引用物品与空分组", () => {
  const drop = { itemId: 3, source: "felling" as const };
  const { catalog, gameplayTags } = catalogFixture({
    plants: plantsDataFixture({
      items: [
        plantItemFixture({
          id: 1,
          name: "苹果树",
          treeDrops: [drop, { itemId: 4, source: "fruit" }],
        }),
        plantItemFixture({
          id: 2,
          name: "花树",
          treeDrops: [drop],
        }),
        plantItemFixture({ id: 3, name: "树胶" }),
        plantItemFixture({ id: 4, name: "果实" }),
      ],
      series: [plantSeriesFixture({ id: 10, plantIds: [2, 1] })],
    }),
  });
  catalog.items = catalog.items.filter((item) => item.id !== 3);
  catalog.items.push({ kind: "reference", id: 3, name: "树胶", description: null, image: null });
  const data = projectFixtureOmnidex(
    catalog,
    imageIndexFixture(catalog),
    createGameplayTagIndex(gameplayTags.tags),
  ).plants;
  const groups = data.series[0].summary.drops.groups;
  expect(groups.map((group) => group.treeId)).toEqual([1]);
  expect(groups[0].entries).toMatchObject([{ itemId: 4, source: "fruit" }]);
  expect(data.sourceTreesByItemId.has(3)).toBe(false);
  expect(data.sourceTreesByItemId.get(4)?.map((item) => item.id)).toEqual([1]);
});

test("树木掉落的创想卡共用配方卡面并指向产物", () => {
  const { catalog, gameplayTags } = catalogFixture({
    plants: plantsDataFixture({
      items: [plantItemFixture({ id: 1, treeDrops: [{ itemId: 3, source: "felling" }] })],
      series: [],
    }),
  });
  addFixtureRecords(
    catalog,
    gameplayTags,
    {
      kind: "furniture",
      id: 2,
      name: "木椅",
      image: { assetId: "chair.webp", variant: "icon" },
    },
    {
      kind: "inspoCard",
      id: 3,
      name: "创想卡：木椅",
      image: { assetId: "card-icon.webp", variant: "icon" },
      front: { background: { assetId: "card-frame.webp", variant: "card-background" } },
      inspoBoxId: null,
      craftingRecipe: { productItemId: 2, craftingMaterials: null },
    },
  );
  const view = projectFixtureOmnidex(
    catalog,
    imageIndexFixture(catalog),
    createGameplayTagIndex(gameplayTags.tags),
  );
  const [drop] = view.plants.items[0].summary.drops.groups[0].entries;
  expect(drop).toMatchObject({
    itemId: 3,
    item: {
      name: "创想卡：木椅",
      browsable: false,
      card: {
        face: view.furniture.items[0].inspoCards[0].face,
        targetId: 2,
      },
    },
  });
  expect(drop.item?.card?.face.foreground).toBe("chair.webp");
});

test("flower and tree stage mappings include formal intermediate shrubs without linking fruit as a seed product", () => {
  const tree = plantSeedFixture({
    id: 20,
    plantIds: [1],
    growth: {
      kind: "staged",
      stages: [
        { stageItemId: 10, rarity: null, name: "苗", image: null, relatedPlantId: null },
        { stageItemId: 1, rarity: null, name: "树", image: null, relatedPlantId: 1 },
        { stageItemId: 11, rarity: null, name: "后续形态", image: null, relatedPlantId: null },
      ],
    },
  });
  const flower = plantSeedFixture({ id: 21, plantIds: [3] });
  const { catalog, gameplayTags } = catalogFixture({
    plants: plantsDataFixture({
      items: [
        plantItemFixture({
          id: 1,
          treeDrops: [{ itemId: 2, source: "fruit" }],
        }),
        plantItemFixture({ id: 2 }),
        plantItemFixture({ id: 3 }),
      ],
      series: [plantSeriesFixture({ id: 100, plantIds: [1, 3] })],
      seeds: [tree, flower],
    }),
  });
  const data = projectFixtureOmnidex(
    catalog,
    imageIndexFixture(catalog),
    createGameplayTagIndex(gameplayTags.tags),
  ).plants;
  expect(data.items[0].summary.seeds.map((seed) => seed.id)).toEqual([20]);
  expect(data.items[1].summary.seeds).toEqual([]);
  expect(data.items[2].summary.seeds.map((seed) => seed.id)).toEqual([21]);
  expect(data.series[0].summary.seeds).toHaveLength(2);
  expect(plantsDetail(data, "items", 1)).toMatchObject({
    seeds: [{ id: 20 }],
    growth: [{ kind: "sequence", stages: [{ id: 10 }, { id: 1 }, { id: 11 }] }],
  });
  expect(plantsDetail(data, "items", 2)).toMatchObject({ seeds: [], growth: [] });
  expect(data.seedsByPlantId.get(11)).toMatchObject([{ id: 20 }]);
});
