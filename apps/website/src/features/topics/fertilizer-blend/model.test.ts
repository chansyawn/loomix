import { emptyFertilizerBlend } from "@loomix/schema/fertilizer-blend";
import { expect, test } from "vite-plus/test";
import {
  calculateFertilizerBlend,
  defaultLevel,
  fertilizerBlendSearch,
  indexFertilizerBlend,
  levelOutputCap,
  levelUnlockedEffects,
  listIngredients,
  selectableLevels,
  selectInitialIngredient,
  setIngredientCount,
} from "./model";

const data = emptyFertilizerBlend();
data.ingredients = [
  {
    itemId: 30128,
    rank: 0,
    score: 1,
    effects: { yield: 0, vigor: 0.5, maturity: 0 },
  },
  {
    itemId: 120121,
    rank: 0,
    score: 3,
    effects: { yield: 5, vigor: 5, maturity: 5 },
  },
];
data.levels = [
  {
    level: 3,
    displayLevel: 3,
    output: [
      { scorebar: 15, min: 15, max: 15 },
      { scorebar: 7, min: 10, max: 10 },
      { scorebar: 0, min: 2, max: 2 },
    ],
    time: [
      { max: 7, minutes: 160 },
      { max: 15, minutes: 240 },
    ],
  },
];
const index = indexFertilizerBlend(data);
const stone = (count: number) => ({ itemId: 30128, count });

test("按严格门槛和种植等级计算预计份数与耗时", () => {
  expect(calculateFertilizerBlend(data, index, 3, [])?.output).toBeUndefined();
  for (const [count, bags] of [
    [7, 2],
    [8, 10],
    [15, 10],
    [16, 15],
  ] as const)
    expect(calculateFertilizerBlend(data, index, 3, [stone(count)])?.output?.max).toBe(bags);
  expect(calculateFertilizerBlend(data, index, 3, [stone(13)])).toMatchObject({
    output: { min: 10, max: 10 },
    minutes: 240,
  });
});

test("效果位保留小数，累加后显示封顶，限制整桶原料件数", () => {
  expect(calculateFertilizerBlend(data, index, 3, [stone(1)])?.effects.vigor).toBe(0.5);
  expect(
    calculateFertilizerBlend(data, index, 3, [{ itemId: 120121, count: 21 }])?.effects,
  ).toEqual({ yield: 100, vigor: 100, maturity: 100 });
  expect(setIngredientCount([stone(40)], { itemId: 120121, count: 11 }, 50)).toEqual([
    stone(40),
    { itemId: 120121, count: 10 },
  ]);
  expect(calculateFertilizerBlend(data, index, 3, [stone(51)])).toBeNull();
});

test("详情带入只接受已配置的原料并初始化一份", () => {
  expect(selectInitialIngredient(index, fertilizerBlendSearch.parse({ itemId: 30128 }))).toEqual(
    stone(1),
  );
  expect(
    selectInitialIngredient(index, fertilizerBlendSearch.parse({ itemId: 1 })),
  ).toBeUndefined();
  expect(
    selectInitialIngredient(index, fertilizerBlendSearch.parse({ itemId: -1 })),
  ).toBeUndefined();
});

test("原料列表按效果筛选，按点数或回收价排序且缺少回收价的排在最后", () => {
  const items = [
    { id: 30128, name: "碎石", recycleAmount: 20 },
    { id: 120121, name: "玉米", recycleAmount: null },
    { id: 999, name: "未收录", recycleAmount: 5 },
  ];
  const list = (filter: "all" | "yield" | "vigor" | "maturity", sort: string, query = "") =>
    listIngredients(items, index, { filter, sort: sort as "default", query }).map(({ id }) => id);
  expect(list("all", "default")).toEqual([30128, 120121]);
  expect(list("yield", "default")).toEqual([120121]);
  expect(list("vigor", "points-desc")).toEqual([120121, 30128]);
  expect(list("vigor", "points-asc")).toEqual([30128, 120121]);
  expect(list("all", "price-asc")).toEqual([30128, 120121]);
  expect(list("all", "price-desc")).toEqual([30128, 120121]);
  expect(list("all", "default", "玉")).toEqual([120121]);
  expect(list("all", "default", "yumi")).toEqual([120121]);
  expect(list("all", "default", "sui")).toEqual([30128]);
  expect(list("all", "default", "ym")).toEqual([120121]);
  expect(list("all", "default", "zzz")).toEqual([]);
});

test("可选等级只包含显示等级等于档位的档位，默认选最高一级", () => {
  const blend = emptyFertilizerBlend();
  const tier = (level: number, displayLevel: number) => ({
    ...data.levels[0]!,
    level,
    displayLevel,
  });
  blend.levels = [tier(1, 1), tier(2, 2), tier(3, 2)];
  expect(selectableLevels(blend)).toEqual([1, 2]);
  expect(defaultLevel(blend)).toBe(2);
  // 游戏开放更多等级后，默认等级随之上移。
  blend.levels = [tier(1, 1), tier(2, 2), tier(3, 3), tier(4, 3)];
  expect(selectableLevels(blend)).toEqual([1, 2, 3]);
  expect(defaultLevel(blend)).toBe(3);
});

test("等级产出上限取最高档产出，解锁效果按解锁等级匹配", () => {
  expect(levelOutputCap(data, 3)).toBe(15);
  expect(levelOutputCap(data, 99)).toBeUndefined();
  expect(levelUnlockedEffects(data, 3)).toEqual(["yield"]);
  expect(levelUnlockedEffects(data, 4)).toEqual(["vigor"]);
  expect(levelUnlockedEffects(data, 5)).toEqual([]);
});
