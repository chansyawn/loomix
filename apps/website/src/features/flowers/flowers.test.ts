// @vitest-environment happy-dom
import { createMemoryHistory } from "@tanstack/react-router";
import { afterEach, expect, test, vi } from "vite-plus/test";
import { catalogFixture, fixtureRequest } from "@/features/omnidex/data/fixture";
import { plantsDetail } from "@/features/plants/detail";
import { omnidexDetailFixture, imageIndexFixture } from "@/features/omnidex/data/fixture";
import { flowerBreedingSeries } from "@/features/plants/flower-breeding-series";
import { plantItemFixture, plantSeriesFixture, plantsDataFixture } from "@/features/plants/fixture";
import { getRouter } from "@/router";
import { projectFlowerBreeding } from "./data";
import { selectedFlowerSeries } from "./search";

const image = `assets/${"a".repeat(64)}.webp`;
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
const resources = catalogFixture({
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
});

function flowersRouter(href: string) {
  const router = getRouter();
  router.update({ history: createMemoryHistory({ initialEntries: [href] }) });
  return router;
}

afterEach(() => vi.unstubAllGlobals());

test("专题与花朵、系列详情使用相同的成员、图片和有效配方", () => {
  const series = projectFlowerBreeding(resources.catalog, imageIndexFixture(resources.catalog));
  expect(series.map(({ id }) => id)).toEqual([100, 200]);
  expect(series[0]).toEqual({
    id: lily.id,
    name: lily.name,
    members: [2, 1, 3].map((id) => ({ id, name: `花${id}`, image, rarity: null })),
    recipes: lily.flowerBreeding?.slice(0, 2),
  });
  for (const [view, id] of [
    ["items", "1"],
    ["series", "100"],
  ] as const) {
    const detail = plantsDetail(
      omnidexDetailFixture(
        resources.catalog,
        imageIndexFixture(resources.catalog),
        resources.gameplayTags,
      ).view.plants,
      view,
      Number(id),
    );
    expect(detail).toMatchObject({ breeding: [series[0]] });
  }
});

test("组图时去重成员并过滤无法解析的亲本和产物", () => {
  const incomplete = { ...lily, plantIds: [1, 1, 3, 9] };
  const items = new Map(flowers.map((item) => [item.id, item]));
  const [series] = flowerBreedingSeries(incomplete, items);
  expect(series.members.map(({ id }) => id)).toEqual([1, 3]);
  expect(series.recipes).toEqual([{ parentItemIds: [1, 1], productItemId: 3 }]);
  expect(flowerBreedingSeries({ ...incomplete, plantIds: [1, 9] }, items)).toEqual([]);
});

test("未收录配方时返回空专题", () => {
  const { catalog } = catalogFixture();
  const series = projectFlowerBreeding(catalog, imageIndexFixture(catalog));
  expect(series).toEqual([]);
  expect(selectedFlowerSeries(series)).toBeUndefined();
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
