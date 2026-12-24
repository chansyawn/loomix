import type { ListSort } from "@/features/wiki-pages/list-page/sort";
import { emptyFertilizerBlend, parseFertilizerBlend } from "@loomix/schema/fertilizer-blend";
import { expect, test } from "vite-plus/test";
import { getLocale, overwriteGetLocale } from "@/paraglide/runtime.js";
import { datasetFixture, material } from "../../../../../packages/schema/tests/fixture";
import { withFertilizerDescriptions } from "./data";
import { fertilizerSearchFor, fertilizerSearchSchema, resolveFertilizerSearch } from "./search";
import {
  calculateFertilizer,
  effectUnlockLevel,
  fertilizerEffectLabels,
  indexFertilizer,
  levelOutputCap,
  levelUnlockedEffects,
  listIngredients,
  selectableLevels,
  setIngredientCount,
} from "./model";

test.each([
  ["zh-Hans", "生长", "健壮", "发育"],
  ["zh-Hant", "生長", "健壯", "發育"],
  ["en", "Yield", "Vigor", "Maturity"],
  ["ja", "収量", "品質", "生育"],
] as const)("配肥效果按 %s 的客户端字段对应", (locale, growth, vigor, maturity) => {
  const original = getLocale;
  try {
    overwriteGetLocale(() => locale);
    expect(fertilizerEffectLabels).toEqual({ yield: growth, vigor, maturity });
  } finally {
    overwriteGetLocale(original);
  }
});

test.each([
  ["fr", "sauf celles qui mûrissent en un jour"],
  ["ko", "하루 만에 자라는 작물에는 효과가 없어요"],
] as const)("%s 成品说明保留单日成熟限制且不改写客户端原文", (locale, limitation) => {
  const original = getLocale;
  try {
    overwriteGetLocale(() => locale);
    const { catalog, fertilizerBlend } = datasetFixture();
    catalog.items = [{ ...material(1), kind: "utilityItem", description: "原文" }, material(2)];
    fertilizerBlend.products = [{ itemId: 1, effect: "maturity" }];
    const result = withFertilizerDescriptions(catalog, fertilizerBlend);
    expect(result.items[0]?.description).toContain(limitation);
    expect(result.items[1]).toEqual(catalog.items[1]);
    expect(catalog.items[0]?.description).toBe("原文");
  } finally {
    overwriteGetLocale(original);
  }
});

const data = emptyFertilizerBlend();
data.ingredients = [
  {
    itemId: 30128,
    rarity: 0,
    score: 1,
    effects: { yield: 0, vigor: 0.5, maturity: 0 },
  },
  {
    itemId: 120121,
    rarity: 0,
    score: 3,
    effects: { yield: 5, vigor: 5, maturity: 5 },
  },
];
data.levels = [
  {
    level: 3,
    displayLevel: 2,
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
  expect(setIngredientCount([stone(40)], { itemId: 120121, count: 11 }, 50)).toEqual([
    stone(40),
    { itemId: 120121, count: 10 },
  ]);
  expect(calculateFertilizer(data, index, 2, [stone(51)])).toBeNull();
});

test("配肥从详情带入一份原料，分享时保留用量、选择顺序和零级", () => {
  const blend = {
    ...data,
    levels: [...data.levels, { ...data.levels[0]!, level: 1, displayLevel: 0 }],
  };
  const resolve = (raw: unknown) =>
    resolveFertilizerSearch({ blend, index }, fertilizerSearchSchema.parse(raw));
  expect(resolve(fertilizerSearchFor([stone(1)]))).toMatchObject({
    level: 2,
    selected: [stone(1)],
  });
  const selected = [{ itemId: 120121, count: 8 }, stone(42)];
  expect(resolve(fertilizerSearchFor(selected, 0))).toMatchObject({ level: 0, selected });
  expect(resolve({ level: 1, itemId: 30128 })).toMatchObject({ level: 2, selected: [] });
});

test("配肥逐项舍弃无效、重复和超量原料，剩余配方仍可计算", () => {
  const search = fertilizerSearchSchema.parse({
    level: -1,
    ingredients: [
      null,
      [1, 1],
      ["30128", 1],
      [30128, 0],
      [30128, -1],
      [30128, 1.5],
      [30128, 25, 1],
      [30128, 51],
      [30128, 40],
      [30128, 1],
      [120121, 11],
      [120121, 2],
    ],
  });
  const { selected, level } = resolveFertilizerSearch({ blend: data, index }, search);
  expect(selected).toEqual([stone(40), { itemId: 120121, count: 2 }]);
  expect(level).toBe(2);
  expect(calculateFertilizer(data, index, level!, selected)?.output?.max).toBe(15);
});

test("原料列表按效果筛选，按点数或出售价排序且缺少出售价的排在最后", () => {
  const items = [
    { id: 30128, name: "碎石", effects: data.ingredients[0]!.effects, sellAmount: 20 },
    { id: 120121, name: "玉米", effects: data.ingredients[1]!.effects, sellAmount: null },
  ];
  const list = (filter: "" | "yield" | "vigor" | "maturity", sort: ListSort, query = "") =>
    listIngredients(items, { filter, sort, query }).rows.map(({ id }) => id);
  expect(list("", "original")).toEqual([30128, 120121]);
  expect(list("yield", "original")).toEqual([120121]);
  expect(list("vigor", "points-desc")).toEqual([120121, 30128]);
  expect(list("vigor", "points-asc")).toEqual([30128, 120121]);
  expect(list("", "basePrice-asc")).toEqual([30128, 120121]);
  expect(list("", "basePrice-desc")).toEqual([30128, 120121]);
  expect(list("", "original", "玉")).toEqual([120121]);
  expect(list("", "original", "yumi")).toEqual([120121]);
  expect(list("", "original", "sui")).toEqual([30128]);
  expect(list("", "original", "ym")).toEqual([120121]);
  expect(list("", "original", "zzz")).toEqual([]);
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
  expect(selectableLevels(blend)).toEqual([0, 1, 2, 3, 4, 12]);
  expect(selectableLevels(emptyFertilizerBlend()).at(-1)).toBeUndefined();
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

test("资源拒绝与客户端档位不一致的显示等级", () => {
  const tier = data.levels[0]!;
  expect(() =>
    parseFertilizerBlend({ ...data, levels: [{ ...tier, displayLevel: tier.level }] }),
  ).toThrow(/displayLevel/);
});

test("资源拒绝乱序和缺失的产出或耗时档位", () => {
  const tier = data.levels[0]!;
  for (const invalid of [
    { ...tier, output: [...tier.output].reverse() },
    { ...tier, time: [...tier.time].reverse() },
    { ...tier, output: [] },
    { ...tier, time: [] },
  ]) {
    expect(() => parseFertilizerBlend({ ...data, levels: [invalid] })).toThrow();
  }
});
