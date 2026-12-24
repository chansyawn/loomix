// @vitest-environment happy-dom
import { createMemoryHistory } from "@tanstack/react-router";
import { afterEach, expect, test, vi } from "vite-plus/test";
import {
  catalogFixture,
  fixtureRequest,
  imageIndexFixture,
  omnidexDetailFixture,
} from "@/features/omnidex/data/fixture";
import { plantsDetail } from "@/features/plants/detail";
import { flowerBreedingSeries } from "@/features/plants/flower-breeding-series";
import type { FlowerBreedingSeries } from "@/features/plants/model";
import { plantItemFixture, plantSeriesFixture, plantsDataFixture } from "@/features/plants/fixture";
import { getRouter } from "@/router";
import { flowerBreedingLocation, flowersSearchSchema, selectedFlowerSeries } from "./search";
import { flowerLineage } from "@/features/plants/flower-lineage";

const image = `assets/${"a".repeat(64)}.webp`;
const stockImage = `assets/${"b".repeat(64)}.webp`;
const budImage = `assets/${"c".repeat(64)}.webp`;
const flowers = [1, 2, 3, 4].map((id) =>
  plantItemFixture({ id, name: `花${id}`, plantType: "flower", image }),
);
const lily = plantSeriesFixture({
  id: 100,
  name: "百合",
  plantIds: [2, 1, 3, 5],
  flowerBreeding: [
    { parentItemIds: [1, 1], productItemId: 3 },
    { parentItemIds: [1, 2], productItemId: 3 },
    { parentItemIds: [1, 5], productItemId: 3 },
  ],
});
const resources = catalogFixture(
  {
    plants: plantsDataFixture({
      items: [...flowers, plantItemFixture({ id: 5, plantType: "crop" })],
      series: [
        plantSeriesFixture({
          id: 200,
          plantIds: [2, 4],
          flowerBreeding: [{ parentItemIds: [2, 2], productItemId: 4 }],
        }),
        plantSeriesFixture({ id: 300, plantIds: [1] }),
        lily,
      ],
    }),
  },
  [
    {
      kind: "flowerPlant",
      id: 50,
      name: "花株",
      harvestItemId: 1,
      budItemId: 12,
      seedlingItemId: 39,
      image: { assetId: stockImage, variant: "icon" },
    },
    { kind: "growthStage", id: 39, name: "花苗", image: { assetId: image, variant: "icon" } },
    { kind: "growthStage", id: 12, name: "花苞", image: { assetId: budImage, variant: "icon" } },
  ],
);

function projectPlants({ catalog, gameplayTags }: typeof resources) {
  return omnidexDetailFixture(catalog, imageIndexFixture(catalog), gameplayTags).view.plants;
}

function flowersRouter(href: string) {
  const router = getRouter();
  router.update({ history: createMemoryHistory({ initialEntries: [href] }) });
  return router;
}

afterEach(() => vi.unstubAllGlobals());

test("专题与花朵、系列详情按花色关联花株和花苞，缺少植株时仍展示花朵", () => {
  const plants = projectPlants(resources);
  const series = plants.breeding;
  expect(series.map(({ id }) => id)).toEqual([100, 200]);
  expect(series[0]).toEqual({
    id: lily.id,
    name: lily.name,
    members: [
      { id: 2, name: "花2", image, rarity: null },
      { id: 1, name: "花1", image, rarity: null, stockImage, budImage },
      { id: 3, name: "花3", image, rarity: null },
    ],
    recipes: lily.flowerBreeding?.slice(0, 2),
  });
  for (const [view, id] of [
    ["items", 1],
    ["series", 100],
  ] as const) {
    const detail = plantsDetail(plants, view, id);
    expect(detail).toMatchObject({ breeding: [series[0]] });
  }
});

test("组图时去重成员并过滤无法解析的亲本和产物", () => {
  const incomplete = { ...lily, plantIds: [1, 1, 3, 9] };
  const items = new Map(flowers.map((item) => [item.id, item]));
  const [series] = flowerBreedingSeries(incomplete, items, new Map());
  expect(series.members.map(({ id }) => id)).toEqual([1, 3]);
  expect(series.recipes).toEqual([{ parentItemIds: [1, 1], productItemId: 3 }]);
  expect(flowerBreedingSeries({ ...incomplete, plantIds: [1, 9] }, items, new Map())).toEqual([]);
});

test("未收录配方时返回空专题", () => {
  const series = projectPlants(catalogFixture()).breeding;
  expect(series).toEqual([]);
  expect(selectedFlowerSeries(series)).toBeUndefined();
});

test("从详情打开杂交工具时保留品种，仅在指定目标花色时带上目标", () => {
  const router = flowersRouter("/omnidex/2#flower-breeding");
  const series = projectPlants(resources).breeding;
  for (const target of [undefined, 4]) {
    const location = router.buildLocation(flowerBreedingLocation(200, target));
    expect(location.pathname).toBe("/flowers");
    expect(location.hash).toBe("");
    const search = flowersSearchSchema.parse(location.search);
    const selected = selectedFlowerSeries(series, search.series)!;
    expect(selected.id).toBe(200);
    expect(flowerLineage(selected, search.target)?.target?.id).toBe(target);
    expect(new URLSearchParams(location.searchStr).has("target")).toBe(target !== undefined);
  }
});

test("默认和无效目标展示全部配方，指定目标时只保留相关路线", () => {
  const series: FlowerBreedingSeries = {
    id: 100,
    name: "百合",
    members: flowers,
    recipes: [
      { parentItemIds: [1, 1], productItemId: 3 },
      { parentItemIds: [1, 2], productItemId: 4 },
    ],
  };
  for (const target of [undefined, 1, 999]) {
    const result = flowerLineage(series, target);
    expect(result?.target).toBeUndefined();
    expect(result?.recipes).toEqual(series.recipes);
  }
  expect(flowerLineage(series, 4)?.recipes).toEqual(series.recipes.slice(1));
});

test("按目标花色追溯亲本，保留同株配方并排除无关产出", () => {
  const series: FlowerBreedingSeries = {
    id: 100,
    name: "百合",
    members: flowers,
    recipes: [
      { parentItemIds: [1, 1], productItemId: 3 },
      { parentItemIds: [3, 1], productItemId: 4 },
      { parentItemIds: [2, 2], productItemId: 1 },
    ],
  };
  const final = flowerLineage(series, 4);
  expect(final?.target?.id).toBe(4);
  expect(final?.recipes).toEqual(series.recipes);
  const earlier = flowerLineage(series, 1);
  expect(earlier?.targets.map(({ id }) => id)).toEqual([3, 4, 1]);
  expect(earlier?.recipes).toEqual(series.recipes.slice(-1));
  expect(flowerLineage({ ...series, recipes: [] })).toBeNull();
});

test("同一产物有多种配方或亲本形成循环时保留全部相关配方", () => {
  const [series] = projectPlants(resources).breeding;
  const alternatives = flowerLineage(series, 3);
  expect(alternatives?.targets.map(({ id }) => id)).toEqual([3]);
  expect(alternatives?.recipes).toEqual(series.recipes);
  const cycle = flowerLineage(
    {
      ...series,
      recipes: [
        { parentItemIds: [1, 2], productItemId: 3 },
        { parentItemIds: [3, 3], productItemId: 1 },
      ],
    },
    3,
  );
  expect(cycle?.recipes).toHaveLength(2);
  expect(flowersSearchSchema.parse({ series: 100, target: -2 })).toEqual({
    series: 100,
    target: undefined,
  });
  expect(flowersSearchSchema.parse({ series: 100, target: 3 })).toEqual({ series: 100, target: 3 });
});

test("路由按系列 ID 切换，失效或非法参数回退，切换沿用已加载的资源", async () => {
  const request = vi
    .fn(fixtureRequest(resources))
    .mockResolvedValueOnce(new Response(null, { status: 503 }));
  vi.stubGlobal("fetch", request);
  const router = flowersRouter("/flowers");
  await router.load();
  expect(router.state.matches.at(-1)?.status).toBe("error");
  await router.invalidate();
  const current = () => {
    const match = router.state.matches.find((entry) => entry.routeId === "/flowers");
    return selectedFlowerSeries(match?.loaderData?.data ?? [], match?.search.series)?.id;
  };
  expect(current()).toBe(100);
  const initialRequests = request.mock.calls.length;
  expect(initialRequests).toBe(2);
  for (const [id, expected] of [
    [200, 200],
    [300, 100],
    [0, 100],
    [undefined, 100],
  ] as const) {
    await router.navigate({
      to: "/flowers",
      search: { series: id },
      replace: true,
      resetScroll: false,
    });
    expect(current()).toBe(expected);
  }
  expect(request).toHaveBeenCalledTimes(initialRequests);
  expect(router.matchRoutes("/flowers", { series: "bad" }).at(-1)?.search).toEqual({});
});
