import { loadCategoryDetail } from "@/features/omnidex/data/fixture";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { createGameplayTagIndex } from "@loomix/schema/gameplay-tags";
import { catalogFixture, fixtureRequest } from "../data/fixture.ts";
import type { DishItem, DishSeries } from "@loomix/schema/website-views/omnidex/dishes/model";
import { createIngredientTagSource } from "@loomix/schema/website-views/omnidex/ingredients/tag-source";
import { dishesDetail } from "@loomix/schema/website-views/omnidex/dishes/detail";

const first: DishItem = {
  id: 1,
  name: "星露烤鱼",
  image: null,
  description: "香气浓郁",
  quality: 2,
  difficultyIcon: null,
  cookwareIcon: null,
  difficulty: "中等",
  galaxyFlavor: ["星屿", "禾夏"],
  cookware: "烤架",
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
  tastes: ["甜"],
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
  quality: null,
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
  ingredientTagSource: createIngredientTagSource(createGameplayTagIndex([]), []),
  ingredientItemsById: new Map(),
};

afterEach(() => vi.unstubAllGlobals());

describe("dish details", () => {
  it("returns known series memberships and reports incomplete membership data", () => {
    expect(dishesDetail(data, "items", 1)).toEqual({
      kind: "item",
      record: first,
      series: [group],
      slots: [],
      hasUnconfirmedSeriesMembership: true,
    });
    expect(dishesDetail({ ...data, series: [] }, "items", 1)).toMatchObject({ series: [] });
    expect(
      dishesDetail({ ...data, items: [first], series: [{ ...group, dishIds: null }] }, "items", 1),
    ).toMatchObject({ series: [], hasUnconfirmedSeriesMembership: true });
  });

  it("preserves member order and distinguishes unknown members from an empty series", () => {
    expect(dishesDetail(data, "series", 3)).toMatchObject({ items: [second, first] });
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
        expect(error).toBeInstanceOf(Error);
      }
    }
  });

  it("loads validated content and keeps network or schema failures retryable", async () => {
    vi.stubGlobal("fetch", vi.fn(fixtureRequest(catalogFixture({ dishes: data }))));
    expect(await loadCategoryDetail("dishes", "1")).toMatchObject({
      record: first,
    });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 503 })));
    await expect(loadCategoryDetail("dishes", "1")).rejects.toThrow("503");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}")));
    await expect(loadCategoryDetail("dishes", "1")).rejects.toThrow();
  });
});
