// @vitest-environment happy-dom
import { createMemoryHistory, createRouter } from "@tanstack/react-router";
import { afterEach, expect, test, vi } from "vite-plus/test";
import { catalogFixture, fixtureRequest } from "@/features/omnidex/data/fixture";
import { loadPlantsDetail } from "@/features/omnidex/plants/detail";
import { flowerHybridizationSeries } from "@/features/omnidex/plants/flower-hybridization-series";
import {
  plantItemFixture,
  plantSeriesFixture,
  plantsDataFixture,
} from "@/features/omnidex/plants/fixture";
import { routeTree } from "@/routeTree.gen";
import { loadFlowersTopic } from "./data";
import { selectedFlowerSeries } from "./search";

const image = `assets/${"a".repeat(64)}.webp`;
const flowers = [1, 2, 3, 4].map((id) =>
  plantItemFixture({ id, name: `花${id}`, category: "花", image }),
);
const lily = plantSeriesFixture({
  id: 100,
  name: "百合",
  plantIds: [2, 1, 3, 5],
  flowerHybridization: [
    { parentItemIds: [1, 1], productItemId: 3 },
    { parentItemIds: [1, 2], productItemId: 3 },
    { parentItemIds: [1, 5], productItemId: 3 },
  ],
});
const resources = catalogFixture({
  plants: plantsDataFixture({
    items: [...flowers, plantItemFixture({ id: 5, category: "作物" })],
    series: [
      plantSeriesFixture({
        id: 200,
        plantIds: [2, 4],
        flowerHybridization: [{ parentItemIds: [2, 2], productItemId: 4 }],
      }),
      plantSeriesFixture({ id: 300, plantIds: [1] }),
      lily,
    ],
  }),
});

function flowersRouter(href: string) {
  return createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [href] }),
  });
}

afterEach(() => vi.unstubAllGlobals());

test("专题与花朵、系列详情使用相同的成员、图片和有效配方", async () => {
  vi.stubGlobal("fetch", fixtureRequest(resources));
  const topic = await loadFlowersTopic();
  expect(topic.map(({ id }) => id)).toEqual([100, 200]);
  expect(topic[0]).toEqual({
    id: lily.id,
    name: lily.name,
    members: [2, 1, 3].map((id) => ({ id, name: `花${id}`, image })),
    recipes: lily.flowerHybridization?.slice(0, 2),
  });
  for (const [view, id] of [
    ["items", "1"],
    ["series", "100"],
  ] as const) {
    const detail = await loadPlantsDetail(view, id);
    expect(detail).toMatchObject({ hybridization: [topic[0]] });
  }
});

test("组图时去重成员并过滤无法解析的亲本和产物", () => {
  const incomplete = { ...lily, plantIds: [1, 1, 3, 9] };
  const items = new Map(flowers.map((item) => [item.id, item]));
  const [series] = flowerHybridizationSeries(incomplete, items);
  expect(series.members.map(({ id }) => id)).toEqual([1, 3]);
  expect(series.recipes).toEqual([{ parentItemIds: [1, 1], productItemId: 3 }]);
  expect(flowerHybridizationSeries({ ...incomplete, plantIds: [1, 9] }, items)).toEqual([]);
});

test("未收录配方时返回空专题，目录引用损坏时加载失败", async () => {
  const empty = catalogFixture();
  vi.stubGlobal("fetch", fixtureRequest(empty));
  expect(await loadFlowersTopic()).toEqual([]);
  expect(selectedFlowerSeries([])).toBeUndefined();
  const broken = structuredClone(resources);
  broken.catalog.items = broken.catalog.items.filter(({ id }) => id !== 3);
  vi.stubGlobal("fetch", fixtureRequest(broken));
  await expect(loadFlowersTopic()).rejects.toThrow();
});

test("路由按系列 ID 切换，失效或非法参数回退，切换沿用已加载的资源", async () => {
  const request = vi.fn(fixtureRequest(resources));
  vi.stubGlobal("fetch", request);
  const router = flowersRouter("/flowers");
  await router.load();
  const current = () => {
    const match = router.state.matches.find((entry) => entry.routeId === "/flowers");
    return selectedFlowerSeries(match?.loaderData ?? [], match?.search.series)?.id;
  };
  expect(current()).toBe(100);
  const initialRequests = request.mock.calls.length;
  expect(initialRequests).toBe(3);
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

test("首次请求失败后可通过路由重新加载专题", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(fixtureRequest(resources)).mockResolvedValueOnce(new Response(null, { status: 503 })),
  );
  const router = flowersRouter("/flowers");
  await router.load();
  expect(router.state.matches.at(-1)?.status).toBe("error");
  await router.invalidate();
  expect(router.state.matches.at(-1)?.status).toBe("success");
});
