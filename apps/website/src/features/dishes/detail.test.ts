import { entrySummary } from "@/features/omnidex/data/entry";
import { isNotFound } from "@tanstack/react-router";
import { describe, expect, it } from "vite-plus/test";
import { createWebsiteTagIndex } from "@/features/omnidex/data/website-tags";
import type { DishItem, DishSeries } from "./model.ts";
import { createIngredientTagSource } from "./ingredients/tag-source";
import { dishesDetail } from "./detail";

const first: DishItem = {
  id: 1,
  name: "星露烤鱼",
  image: null,
  description: "香气浓郁",
  rarity: 2,
  difficultyIcon: null,
  cookwareIcon: null,
  difficulty: { value: "2", label: "中等" },
  galaxyFlavor: [
    { value: "1234", label: "星屿" },
    { value: "1829417119", label: "禾夏" },
  ],
  cookware: { value: "1", label: "烤架" },
  strength: null,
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
  slots: [],
  chanceSource: null,
  recipeItems: [],
};
const second: DishItem = { ...first, id: 2, name: "星露蒸鱼" };
const group: DishSeries = {
  id: 3,
  name: "星露系列",
  image: null,
  description: null,
  rarity: null,
  seriesName: "河鲜",
  dishIds: [2, 1],
};
const data = {
  items: [first, second],
  series: [
    group,
    { ...group, id: 4, name: "空系列", dishIds: [] },
    { ...group, id: 5, name: "未知系列", dishIds: null },
  ],
  ingredientTagSource: createIngredientTagSource(createWebsiteTagIndex([]), []),
  ingredientItemsById: new Map(),
};

describe("dish details", () => {
  it("菜肴单品只投影自身数据与食材信息", () => {
    expect(dishesDetail(data, "items", 1)).toEqual({
      kind: "item",
      record: first,
      recipeTags: new Map(),
      ingredientItemsById: data.ingredientItemsById,
    });
  });

  it("preserves member order and distinguishes unknown members from an empty series", () => {
    expect(dishesDetail(data, "series", 3)).toHaveProperty(
      "items",
      [second, first].map(entrySummary),
    );
    expect(dishesDetail(data, "series", 4)).toMatchObject({ items: [] });
    expect(dishesDetail(data, "series", 5)).toMatchObject({ items: null });
  });

  it("treats missing records and IDs of the wrong kind as not found", () => {
    for (const [view, id] of [
      ["items", 3],
      ["series", 1],
      ["items", 999],
    ] as const) {
      try {
        dishesDetail(data, view, id);
        throw new Error("Expected not found");
      } catch (error) {
        expect(isNotFound(error)).toBe(true);
      }
    }
  });
});
