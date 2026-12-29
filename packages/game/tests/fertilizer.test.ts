import { expect, test } from "vite-plus/test";
import { parseFertilizerBlend } from "@loomix/schema/fertilizer-blend";
import { fertilizerFixture } from "../../schema/tests/fertilizer-fixture.ts";
import {
  calculateFertilizer,
  effectUnlockLevel,
  indexFertilizer,
  levelOutputCap,
  levelUnlockedEffects,
} from "../src/fertilizer.ts";

const data = fertilizerFixture();
const index = indexFertilizer(data);
const stone = (count: number) => ({ itemId: 30128, count });

test("按严格门槛和种植等级计算预计份数与耗时", () => {
  expect(calculateFertilizer(data, index, 2, [])?.output).toBeUndefined();
  for (const [count, bags] of [
    [7, 2],
    [8, 10],
    [15, 10],
    [16, 15],
  ] as const)
    expect(calculateFertilizer(data, index, 2, [stone(count)])?.output?.max).toBe(bags);
  expect(calculateFertilizer(data, index, 2, [stone(13)])).toMatchObject({
    output: { min: 10, max: 10 },
    minutes: 240,
  });
});

test("效果位保留小数，累加后显示封顶，限制整桶原料件数", () => {
  expect(calculateFertilizer(data, index, 2, [stone(1)])?.effects.vigor).toBe(0.5);
  expect(calculateFertilizer(data, index, 2, [{ itemId: 120121, count: 21 }])?.effects).toEqual({
    yield: 100,
    vigor: 100,
    maturity: 100,
  });
  expect(calculateFertilizer(data, index, 2, [stone(51)])).toBeNull();
});

test("配肥显示等级和解锁等级从零开始，4 级产出上限为 35 份", () => {
  const blend = parseFertilizerBlend({
    ...data,
    levels: [
      ...[1, 2, 3, 4, 13].map((level) => ({
        ...data.levels[0]!,
        level,
        displayLevel: level - 1,
      })),
      {
        level: 5,
        displayLevel: 4,
        output: [{ scorebar: 35, min: 35, max: 35 }, ...data.levels[0]!.output],
        time: [...data.levels[0]!.time, { max: 35, minutes: 560 }],
      },
    ],
  });
  expect(effectUnlockLevel(blend, "yield")).toBe(2);
  expect(levelUnlockedEffects(blend, 1)).toEqual([]);
  expect(levelUnlockedEffects(blend, 2)).toEqual(["yield"]);
  expect(levelUnlockedEffects(blend, 3)).toEqual(["vigor"]);
  expect(levelUnlockedEffects(blend, 5)).toEqual(["maturity"]);
  expect(levelOutputCap(blend, 4)).toBe(35);
  expect(levelOutputCap(blend, 99)).toBeUndefined();
  expect(calculateFertilizer(blend, index, 4, [stone(36)])).toMatchObject({
    output: { min: 35, max: 35 },
    minutes: 560,
  });
});

test("原料可累计半分，按预计上限匹配包含等号的耗时档位", () => {
  const blend = fertilizerFixture();
  blend.ingredients[0]!.score = 0.5;
  const lookup = indexFertilizer(blend);
  for (const [count, quantity, minutes] of [
    [14, 2, 160],
    [15, 10, 240],
    [31, 15, 240],
  ]) {
    expect(calculateFertilizer(blend, lookup, 2, [stone(count)])).toMatchObject({
      output: { max: quantity },
      minutes,
    });
  }
});

test("缺少档位、原料或合法数量时不编造计算结果", () => {
  expect(calculateFertilizer(data, index, 1, [stone(1)])).toBeNull();
  expect(calculateFertilizer(data, index, 2, [{ itemId: 0, count: 1 }])).toBeNull();
  for (const count of [0, -1, 1.5, NaN, Infinity]) {
    expect(calculateFertilizer(data, index, 2, [stone(count)])).toBeNull();
  }
  const incomplete = fertilizerFixture();
  incomplete.levels[0]!.time.pop();
  const prediction = calculateFertilizer(incomplete, index, 2, [stone(9)]);
  expect(prediction?.output?.max).toBe(10);
  expect(prediction?.minutes).toBeUndefined();
});
