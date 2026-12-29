import { describe, expect, it } from "vite-plus/test";
import type { DishItem, DishSeries } from "./model.ts";
import { flattenFilterOptions } from "@/features/omnidex/filters/filter-types";
import {
  categoryExpression,
  ingredientsFixture,
  recipeFixture,
  recipeSlot,
} from "./ingredients/fixture";
import { createWebsiteTagIndex } from "@/features/omnidex/data/website-tags";
import { buildIngredientsData } from "./ingredients/model";
import type { IngredientsData } from "./ingredients/model";
import { createIngredientTagSource } from "./ingredients/tag-source";
import { projectDishesView, type DishesBrowserData } from "./data";
import { queryDishes as queryDishTab } from "./query";
import type { DishView, ViewQuery } from "./search";
import { emptyQuery, missing, ungrouped } from "./search";

function item(id: number, fields: Partial<DishItem> = {}): DishItem {
  return {
    id,
    name: "菜肴" + id,
    image: null,
    description: null,
    rarity: null,
    difficultyIcon: null,
    cookwareIcon: null,
    difficulty: null,
    galaxyFlavor: null,
    cookware: null,
    strength: null,
    effects: null,
    tastes: null,
    unlockCondition: null,
    chanceSource: null,
    slots: [],
    recipeItems: [],
    ...fields,
  };
}

const items = [
  item(1, {
    name: "星露烤鱼",
    rarity: 2,
    difficulty: { value: "2", label: "中等" },
    galaxyFlavor: [
      { value: "1234", label: "星屿" },
      { value: "1829417119", label: "禾夏" },
    ],
    cookware: { value: "1", label: "烤架" },
    strength: 5,
    effects: [
      {
        effectId: 1,
        name: "耐力提升",
        description: "耐力上限提升 5 点",
        level: 1,
        uses: null,
        durationSeconds: 30,
      },
    ],
    tastes: ["sweet"],
    unlockCondition: { kind: "chefLevelGreaterOrEqual", level: 5 },
  }),
  item(2, {
    name: "星露蒸鱼",
    rarity: 0,
    difficulty: { value: "1", label: "简单" },
    galaxyFlavor: [{ value: "1829417119", label: "禾夏" }],
    cookware: { value: "2", label: "蒸锅" },
    tastes: ["sweet", "salty"],
  }),
  item(3),
  item(4, {
    name: "Alpha",
    rarity: 2,
    difficulty: { value: "2", label: "中等" },
    cookware: { value: "1", label: "烤架" },
  }),
];
const series: DishSeries[] = [
  {
    id: 100,
    name: "星露系列",
    image: null,
    description: null,
    rarity: 1,
    seriesName: null,
    dishIds: [2, 1],
  },
  {
    id: 101,
    name: "空系列",
    image: null,
    description: null,
    rarity: 2,
    seriesName: null,
    dishIds: [],
  },
  {
    id: 102,
    name: "未定系列",
    image: null,
    description: null,
    rarity: null,
    seriesName: null,
    dishIds: null,
  },
];
const emptyIngredients = (): IngredientsData => ({
  tagSource: createIngredientTagSource(createWebsiteTagIndex([]), []),
  itemsById: new Map(),
  ingredientCandidatesByDishId: new Map(),
  dishesByItemId: new Map(),
});
const browserData = (
  items: DishItem[],
  series: DishSeries[] = [],
  ingredients = emptyIngredients(),
): DishesBrowserData => ({
  items,
  series,
  ingredients,
});
const queryDishes = (data: DishesBrowserData, view: DishView, query: ViewQuery) =>
  queryDishTab(projectDishesView(data, view), query);
const filterGroups = (data: DishesBrowserData, view: DishView = "items") =>
  queryDishes(data, view, emptyQuery()).groups;
const data = browserData(items, series);
const ids = (rows: { id: number }[]) => rows.map((row) => row.id);
const search = (patch: Partial<ReturnType<typeof emptyQuery>>) =>
  queryDishes(data, "items", { ...emptyQuery(), ...patch });

it("系列文档只保留前六张有效成员图片并遵循系列顺序", () => {
  const members = Array.from({ length: 8 }, (_, index) =>
    item(index + 1, { image: index === 6 ? null : `member-${index + 1}.webp` }),
  );
  const collection = { ...series[0], image: null, dishIds: [8, 7, 6, 5, 4, 3, 2, 1] };
  const document = projectDishesView(browserData(members, [collection]), "series");
  expect(document).not.toHaveProperty("items");
  expect(document.rows[0]).toMatchObject({
    memberCount: 8,
    preview: [8, 6, 5, 4, 3, 2].map((id) => ({
      id,
      name: members[id - 1].name,
      image: `member-${id}.webp`,
    })),
  });
});

it("四种语言下同名标签按实际引用的 ID 筛选", () => {
  for (const label of ["禾夏风味", "禾夏風味", "Hexia", "ヘシア"]) {
    const records = browserData([
      item(1, { galaxyFlavor: [{ value: "1829417119", label }] }),
      item(2, { galaxyFlavor: [{ value: "505522258", label }] }),
    ]);
    const result = queryDishes(records, "items", {
      ...emptyQuery(),
      galaxyFlavors: ["1829417119"],
    });
    expect(result.rows.map((row) => row.id)).toEqual([1]);
    const options = filterGroups(records).find((group) => group.key === "galaxyFlavors")!.options;
    expect(options.map((option) => option.label)).toEqual([label, label]);
    expect(options.map((option) => option.count)).toEqual([1, 1]);
  }
});

describe("dish catalog", () => {
  it("盛宴参与普通浏览，配方解锁筛选只匹配适用的菜肴", () => {
    const feast = item(301, {
      chanceSource: { dishCategory: "炖菜", minChefLevel: 4, increasedChanceAtChefLevel: 9 },
    });
    const input = browserData([feast, item(302, {})]);
    expect(ids(queryDishes(input, "items", emptyQuery()).rows)).toEqual([301, 302]);
    expect(
      ids(queryDishes(input, "items", { ...emptyQuery(), difficultyRequirements: ["none"] }).rows),
    ).toEqual([302]);
    expect(
      filterGroups(browserData([feast])).find((group) => group.key === "difficultyRequirements")
        ?.options,
    ).toEqual([]);
  });
  it("preserves source order and searches dish and series names", () => {
    expect(ids(queryDishes(data, "items", emptyQuery()).rows)).toEqual(ids(items));
    expect(ids(queryDishes(data, "series", emptyQuery()).rows)).toEqual(ids(series));
    expect(ids(search({ q: " 鱼 " }).rows)).toEqual([1, 2]);
    expect(ids(search({ q: "ALPHA" }).rows)).toEqual([4]);
    expect(ids(queryDishes(data, "series", { ...emptyQuery(), q: "空" }).rows)).toEqual([101]);
    expect(search({ q: "不存在" }).total).toBe(0);
  });

  it("力气区间包含端点并联动计数，难度按等级排序", () => {
    expect(ids(search({ minStrength: 5 }).rows)).toEqual([1]);
    expect(search({ maxStrength: 4 }).total).toBe(0);
    expect(search({ minStrength: 6, maxStrength: 4 }).total).toBe(0);
    expect(
      search({ minStrength: 6 })
        .groups.find((group) => group.key === "effects")
        ?.options.find((option) => option.value === "1")?.count,
    ).toBe(0);
    expect(ids(search({ sort: "difficulty-asc" }).rows)).toEqual([2, 1, 4, 3]);
    expect(ids(search({ sort: "strength-desc" }).rows)).toEqual([1, 2, 3, 4]);
  });
  it("combines attributes with AND and selected values with OR", () => {
    expect(
      ids(
        search({
          difficulties: ["2", "1"],
          difficultyRequirements: ["level-5"],
          tastes: ["sweet"],
          galaxyFlavors: ["1234"],
          cookwares: ["1"],
          minStrength: 5,
          maxStrength: 5,
          effects: ["1"],
          rarities: ["2"],
          series: ["100"],
        }).rows,
      ),
    ).toEqual([1]);
    expect(ids(search({ galaxyFlavors: ["1829417119"] }).rows)).toEqual([1, 2]);
    expect(ids(search({ cookwares: ["1", "2"] }).rows)).toEqual([1, 2, 4]);
    expect(ids(search({ tastes: ["salty"] }).rows)).toEqual([2]);
    expect(ids(search({ difficultyRequirements: ["none"] }).rows)).toEqual([2, 3, 4]);
    expect(ids(search({ effects: ["1"] }).rows)).toEqual([1]);
  });

  it("filters missing values and does not infer unconfirmed series membership", () => {
    expect(
      ids(
        search({
          difficulties: [missing],
          tastes: [missing],
          galaxyFlavors: [missing],
          cookwares: [missing],
          effects: [missing],
          rarities: [missing],
        }).rows,
      ),
    ).toEqual([3]);
    const absent = search({ series: [ungrouped, "102", "999"] });
    expect(absent.query.series).toEqual([]);
    expect(ids(absent.rows)).toEqual(ids(items));
    const seriesOptions = filterGroups(data).find((group) => group.key === "series")?.options;
    expect(seriesOptions?.map((option) => option.value)).not.toContain("102");
    expect(seriesOptions?.map((option) => option.value)).not.toContain(ungrouped);
    const flavorOptions = filterGroups(data).find(
      (group) => group.key === "galaxyFlavors",
    )?.options;
    expect(flavorOptions).toContainEqual({
      value: "1234",
      label: "星屿",
      count: 1,
      disabled: false,
    });
  });

  it("offers only rarity filters in series view", () => {
    expect(filterGroups(data, "series").map((group) => group.key)).toEqual(["rarities"]);
    expect(ids(queryDishes(data, "series", { ...emptyQuery(), rarities: ["2"] }).rows)).toEqual([
      101,
    ]);
  });

  it("shows missing rarity only when the current view has missing values", () => {
    const completeSeries = browserData([item(1)], [{ ...series[0]!, rarity: 1 }]);
    expect(
      filterGroups(completeSeries, "series")[0]?.options.some((option) => option.value === missing),
    ).toBe(false);
    expect(
      filterGroups(
        browserData([item(1)], [{ ...series[0]!, rarity: null }]),
        "series",
      )[0]?.options.some((option) => option.value === missing),
    ).toBe(true);
  });

  it("sorts by name and rarity with missing values last without mutating input", () => {
    expect(ids(search({ sort: "rarity-desc" }).rows)).toEqual([1, 4, 2, 3]);
    expect(ids(search({ sort: "rarity-asc" }).rows)).toEqual([2, 1, 4, 3]);
    expect(ids(search({ sort: "name-asc" }).rows)).toEqual([3, 1, 2, 4]);
    expect(ids(items)).toEqual([1, 2, 3, 4]);
  });

  it("recognizes ungrouped dishes when every series membership list is known", () => {
    const completeData = browserData(
      items,
      series.filter((group) => group.dishIds !== null),
    );
    expect(
      filterGroups(completeData)
        .find((group) => group.key === "series")
        ?.options.some((option) => option.value === ungrouped),
    ).toBe(true);
    expect(
      ids(queryDishes(completeData, "items", { ...emptyQuery(), series: [ungrouped] }).rows),
    ).toEqual([3, 4]);
  });

  it("filters dishes through the shared ingredient tag semantics", () => {
    const { input, data: ingredients } = ingredientsFixture();
    const data = {
      ...input.dishes,
      ingredients,
      ingredientTagSource: ingredients.tagSource,
      ingredientItemsById: ingredients.itemsById,
    };
    const search = (patch: Partial<ViewQuery>, q = "") =>
      queryDishes(data, "items", { ...emptyQuery(), q, ...patch }).rows;
    expect(ids(search({ ingredientCategories: ["11"] }))).toEqual([100, 102]);
    expect(ids(search({ ingredientCategories: ["13", "12"] }))).toEqual([101, 102]);
    expect(ids(search({ ingredientCategories: ["13"], ingredientQualities: ["31"] }))).toEqual([
      101,
    ]);
    expect(ids(search({ ingredientCategories: ["999"] }))).toEqual(ids(data.items));
    expect(ids(search({ ingredientCategories: ["11"] }, "101"))).toEqual([]);
    expect(ids(search({ ingredientCategories: ["13"] }, "101"))).toEqual([101]);
    expect(
      filterGroups(data)
        .filter((group) => group.key.startsWith("ingredient"))
        .map((group) => group.key),
    ).toEqual(["ingredientCategories", "ingredientColors", "ingredientQualities"]);
    expect(
      flattenFilterOptions(
        filterGroups(data).find((group) => group.key === "ingredientCategories")!.options,
      ).map((option) => option.label),
    ).toContain("虾类");
  });

  it("does not combine dimensions across separate recipe slots", () => {
    const { input } = ingredientsFixture();
    const crossSlotDish = recipeFixture(110, [
      recipeSlot(categoryExpression(13), [5]),
      recipeSlot(categoryExpression(31), [2], 2),
    ]);
    const ingredients = buildIngredientsData({
      ...input,
      dishes: { ...input.dishes, items: [...input.dishes.items, crossSlotDish] },
    });
    const data = {
      ...input.dishes,
      ingredients,
      ingredientTagSource: ingredients.tagSource,
      ingredientItemsById: ingredients.itemsById,
    };

    expect(
      ids(
        queryDishes(data, "items", {
          ...emptyQuery(),
          ingredientCategories: ["13"],
          ingredientQualities: ["31"],
        }).rows,
      ),
    ).toEqual([101]);
  });
});
