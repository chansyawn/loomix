import { isNotFound } from "@tanstack/react-router";
import { expect, test } from "vite-plus/test";
import {
  plantItemFixture,
  plantSeedFixture,
  plantSeriesFixture,
  plantsDataFixture,
} from "./fixture";
import { plantsDetail } from "./detail";
import { entrySummary } from "@/features/omnidex/data/entry";

const first = plantItemFixture({ id: 1, name: "星露花" });
const second = plantItemFixture({ id: 2, name: "星露果" });
const seed = plantSeedFixture({ id: 10, plantIds: [2, 1] });
const group = plantSeriesFixture({ id: 100, plantIds: [2, 1] });
const data = plantsDataFixture({
  items: [first, second],
  seeds: [seed],
  series: [
    group,
    plantSeriesFixture({ id: 200, plantIds: [] }),
    plantSeriesFixture({ id: 300, plantIds: null }),
  ],
});

test("种子、普通植物与作物都有自身详情，含作物的系列仍为普通系列", () => {
  const items = [1, 4, 8].map((id) => plantItemFixture({ id, plantType: "crop" }));
  const input = plantsDataFixture({
    items,
    seeds: [seed],
    series: [plantSeriesFixture({ id: 100, plantIds: [4, 1, 8] })],
  });
  for (const item of items) {
    const detail = plantsDetail(input, "items", item.id);
    if (detail.kind !== "item") throw new Error("应为单品详情");
    expect(detail.record).toMatchObject(entrySummary(item));
    expect(detail).not.toHaveProperty("cooking");
  }
  expect(plantsDetail(input, "seeds", 10)).toMatchObject({
    kind: "seed",
    record: entrySummary(seed),
    relatedPlants: [entrySummary(items[0]!)],
  });
  const seriesDetail = plantsDetail(input, "series", 100);
  expect(seriesDetail).toMatchObject({ kind: "series", items: [{ id: 4 }, { id: 1 }, { id: 8 }] });
  expect(seriesDetail).not.toHaveProperty("cookingByItemId");
  expect(plantsDetail(input, "seeds", 10)).not.toHaveProperty("cooking");
});

test("独立种子保留关联植物顺序，单品记录来源种子", () => {
  expect(plantsDetail(data, "seeds", 10)).toMatchObject({
    kind: "seed",
    record: entrySummary(seed),
    relatedPlants: [second, first].map(entrySummary),
  });
  expect(plantsDetail(data, "items", 1)).toMatchObject({
    kind: "item",
    record: entrySummary(first),
    seeds: [{ id: seed.id }],
  });
});

test("种子用植株的收获记录和阶段自身身份区分产出，未确定用途的植物保留关联", () => {
  const tree = plantItemFixture({ id: 3, name: "果树" });
  const seed = plantSeedFixture({
    plantIds: [1, 2, 3],
    growth: {
      kind: "staged",
      stages: [
        { stageItemId: 101, rarity: null, name: "flowerPlant", relatedPlantId: 1, image: null },
        { stageItemId: 102, rarity: null, name: "另一花株", relatedPlantId: 1, image: null },
        { stageItemId: 103, rarity: null, name: "阶段", relatedPlantId: 2, image: null },
        {
          stageItemId: tree.id,
          rarity: null,
          name: tree.name,
          relatedPlantId: tree.id,
          image: null,
        },
      ],
    },
  });
  const data = plantsDataFixture({ items: [first, second, tree], seeds: [seed], series: [] });
  for (const id of [101, 102])
    data.stocks.push({ ...first, id, stockCategory: "flowerPlant", areaLoad: 75, harvest: first });
  expect(plantsDetail(data, "seeds", seed.id)).toMatchObject({
    harvests: [entrySummary(first)],
    grownPlants: [entrySummary(tree)],
    relatedPlants: [entrySummary(second)],
  });
});

test("收获物仅在来源植株负荷已知且一致时展示植株负荷", () => {
  const data = plantsDataFixture({ items: [first], series: [] });
  const load = () => {
    const detail = plantsDetail(data, "items", first.id);
    if (detail.kind !== "item") throw new Error("应为单品详情");
    return detail.sourceStockLoad;
  };
  expect(load()).toBeNull();
  const stock = {
    ...first,
    id: 11,
    stockCategory: "flowerPlant" as const,
    harvest: first,
    areaLoad: 75,
  };
  data.stocks.push(stock);
  expect(load()).toBe(75);
  data.stocks.push({ ...stock, id: 12 });
  expect(load()).toBe(75);
  data.stocks[1] = { ...stock, id: 12, areaLoad: null };
  expect(load()).toBeNull();
  data.stocks[1] = { ...stock, id: 12, areaLoad: 200 };
  expect(load()).toBeNull();
});

test("系列成员保留顺序，未知成员与空列表分开表达", () => {
  expect(plantsDetail(data, "series", 100)).toMatchObject({
    items: [second, first].map(entrySummary),
  });
  expect(plantsDetail(data, "series", 200)).toMatchObject({ items: [] });
  expect(plantsDetail(data, "series", 300)).toMatchObject({ items: null });
});

test("错误类型和未知编号返回未找到", () => {
  for (const [view, id] of [
    ["items", 100],
    ["series", 1],
    ["seeds", 1],
    ["items", 999],
    ["seeds", 999],
  ] as const) {
    try {
      plantsDetail(data, view, id);
      throw new Error("应返回未找到");
    } catch (error) {
      expect(isNotFound(error)).toBe(true);
    }
  }
});
