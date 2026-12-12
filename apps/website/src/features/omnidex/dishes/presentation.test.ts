import { describe, expect, it } from "vite-plus/test";
import type { DishItem } from "./model.ts";
import {
  chanceSourceLabel,
  dishUnlockLabel,
  unlockConditionLabel,
  effectSummary,
  effectValues,
  formatTastes,
} from "./presentation";

const dish: DishItem = {
  id: 1,
  name: "测试菜肴",
  image: null,
  description: null,
  quality: null,
  difficultyIcon: null,
  cookwareIcon: null,
  difficulty: null,
  galaxyFlavor: null,
  cookware: null,
  strength: 40,
  effects: [
    {
      effectId: 1,
      name: "大力播洒 一阶",
      description: "浇水范围提升",
      level: 1,
      uses: null,
      durationSeconds: 10,
    },
  ],
  tastes: ["sweet", "salty"],
  unlockCondition: null,
  slots: [],
  chanceSource: null,
  recipeItems: [],
};

describe("dish presentation", () => {
  it("盛宴只在获得方式中说明等级，普通空配方保留解锁提示", () => {
    const chanceSource = { dishCategory: "炖菜", minChefLevel: 4, increasedChanceAtChefLevel: 9 };
    expect(dishUnlockLabel({ ...dish, chanceSource })).toBeNull();
    expect(dishUnlockLabel(dish)).toBe("无额外条件");
    expect(chanceSourceLabel(chanceSource)).toBe(
      "烹饪等级达到 4 级后，制作炖菜时有概率获得。9 级时获得概率提升。",
    );
  });
  it("formats tastes and combines basic and structured effect values", () => {
    expect(formatTastes(dish.tastes)).toBe("甜 / 咸");
    expect(formatTastes(null)).toBeNull();
    expect(effectValues(dish)).toEqual([
      { value: "strength-40", label: "增加 40 力气" },
      { value: "1", label: "大力播洒 一阶" },
    ]);
    expect(effectSummary(effectValues(dish))).toBe("增加 40 力气 · 大力播洒 一阶");
    expect(effectSummary(effectValues({ ...dish, strength: null, effects: null }))).toBeNull();
  });

  it("formats known and absent unlock conditions", () => {
    expect(unlockConditionLabel(undefined)).toBe("解锁资料未收录");
    expect(unlockConditionLabel(null)).toBe("无额外条件");
    expect(unlockConditionLabel({ kind: "chefLevelGreaterOrEqual", level: 5 })).toBe(
      "厨师等级 ≥ 5",
    );
    expect(unlockConditionLabel({ kind: "learnCookRecipeInCategory", categoryId: 4 })).toBe(
      "学会指定类别菜谱（类别 4）",
    );
  });
});
