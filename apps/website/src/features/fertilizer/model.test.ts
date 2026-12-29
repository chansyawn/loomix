import type { ListSort } from "@/features/wiki-pages/list-page/sort";
import { emptyFertilizerBlend } from "@loomix/schema/fertilizer-blend";
import { expect, test } from "vite-plus/test";
import { getLocale, overwriteGetLocale } from "@/paraglide/runtime.js";
import { datasetFixture, material } from "../../../../../packages/schema/tests/fixture";
import { withFertilizerDescriptions } from "./data";
import { fertilizerSearchFor, fertilizerSearchSchema, resolveFertilizerSearch } from "./search";
import { calculateFertilizer, indexFertilizer } from "@loomix/game/fertilizer";
import { fertilizerFixture } from "../../../../../packages/schema/tests/fertilizer-fixture";
import {
  fertilizerEffectLabels,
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

const data = fertilizerFixture();
const index = indexFertilizer(data);
const stone = (count: number) => ({ itemId: 30128, count });

test("增加原料时只使用整桶剩余额度", () => {
  expect(setIngredientCount([stone(40)], { itemId: 120121, count: 11 }, 50)).toEqual([
    stone(40),
    { itemId: 120121, count: 10 },
  ]);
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

test("等级选择按显示级别升序排列，保留零级，空档位没有默认值", () => {
  const levels = [4, 1, 13, 5, 3, 2].map((level) => ({
    ...data.levels[0]!,
    level,
    displayLevel: level - 1,
  }));
  expect(selectableLevels({ ...data, levels })).toEqual([0, 1, 2, 3, 4, 12]);
  expect(selectableLevels(emptyFertilizerBlend()).at(-1)).toBeUndefined();
});
