import { emptyFertilizerBlend } from "@loomix/schema/fertilizer-blend";
import { expect, test } from "vite-plus/test";
import {
  calculateFertilizerBlend,
  fertilizerBlendSearch,
  indexFertilizerBlend,
  selectInitialIngredient,
  setIngredientCount,
} from "./model";

const data = emptyFertilizerBlend();
data.ingredients = [
  {
    itemId: 30128,
    variants: [{ rank: 0, score: 1, effects: { yield: 0, vigor: 0.5, maturity: 0 } }],
  },
  {
    itemId: 120121,
    variants: [{ rank: 0, score: 3, effects: { yield: 5, vigor: 5, maturity: 5 } }],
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
const stone = (count: number) => ({ itemId: 30128, rank: 0, count });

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
    calculateFertilizerBlend(data, index, 3, [{ itemId: 120121, rank: 0, count: 21 }])?.effects,
  ).toEqual({ yield: 100, vigor: 100, maturity: 100 });
  expect(setIngredientCount([stone(40)], { itemId: 120121, rank: 0, count: 11 }, 50)).toEqual([
    stone(40),
    { itemId: 120121, rank: 0, count: 10 },
  ]);
  expect(calculateFertilizerBlend(data, index, 3, [stone(51)])).toBeNull();
});

test("详情带入只接受同一物品已配置的品质并初始化一份", () => {
  expect(
    selectInitialIngredient(index, fertilizerBlendSearch.parse({ itemId: 30128, rank: 0 })),
  ).toEqual(stone(1));
  expect(
    selectInitialIngredient(index, fertilizerBlendSearch.parse({ itemId: 30128, rank: 1 })),
  ).toBeUndefined();
  expect(
    selectInitialIngredient(index, fertilizerBlendSearch.parse({ itemId: 30128, rank: -1 })),
  ).toBeUndefined();
});
