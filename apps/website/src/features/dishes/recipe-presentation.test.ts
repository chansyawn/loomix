import type { IngredientExpression, RecipeSlot } from "@loomix/schema/catalog";
import { describe, expect, it } from "vite-plus/test";
import type { RecycleDisplayPrice } from "@/features/shops/recycle-price";
import type { IngredientItem } from "@/features/omnidex/data/entry";
import {
  buildDishRecipeSlots,
  recipeCandidateQuery,
  type RecipeConditionToken,
} from "./recipe-presentation";

const tagLabels = new Map([
  [10, { name: "蔬菜" }],
  [20, { name: "紫色" }],
]);

function ingredient(id: number, browsable = true): IngredientItem {
  return {
    id,
    name: `食材${id}`,
    image: null,
    description: null,
    rarity: null,
    omnidexCategory: "plants",
    browsable,
  };
}

const slot = (expression: IngredientExpression, itemIds: number[]): RecipeSlot => ({
  kind: "tags",
  position: 1,
  expression,
  itemIds,
});

describe("候选食材查询", () => {
  const candidates = [
    { ...ingredient(4), name: "杏鲍菇" },
    { ...ingredient(2), name: "辣椒", rarity: 0 },
    { ...ingredient(3), name: "龙虾", rarity: 2 },
    { ...ingredient(1), name: "彩椒", rarity: 2 },
    { ...ingredient(5), name: "淡水虾", rarity: 2 },
  ];
  const ids = (items: readonly IngredientItem[]) => items.map(({ id }) => id);

  it("按中文或拼音筛选并保留来源顺序", () => {
    expect(ids(recipeCandidateQuery(" 辣椒 ", "original", () => undefined)(candidates))).toEqual([
      2,
    ]);
    expect(ids(recipeCandidateQuery("lajiao", "original", () => undefined)(candidates))).toEqual([
      2,
    ]);
    expect(ids(recipeCandidateQuery("虾", "original", () => undefined)(candidates))).toEqual([
      3, 5,
    ]);
    expect(recipeCandidateQuery("   ", "original", () => undefined)(candidates)).toBe(candidates);
    expect(recipeCandidateQuery("胡萝卜", "original", () => undefined)(candidates)).toEqual([]);
  });

  it("支持品阶和名字双向排序，保留普通品阶并将未知品阶置末", () => {
    expect(ids(recipeCandidateQuery("", "rarity-asc", () => undefined)(candidates))).toEqual([
      2, 1, 5, 3, 4,
    ]);
    expect(ids(recipeCandidateQuery("", "rarity-desc", () => undefined)(candidates))).toEqual([
      1, 5, 3, 2, 4,
    ]);
    expect(ids(recipeCandidateQuery("", "name-asc", () => undefined)(candidates))).toEqual([
      1, 5, 2, 3, 4,
    ]);
    expect(ids(recipeCandidateQuery("", "name-desc", () => undefined)(candidates))).toEqual([
      4, 3, 2, 5, 1,
    ]);
    expect(ids(candidates)).toEqual([4, 2, 3, 1, 5]);
  });

  it("按排序方向取星级价格端点，区分零元与无报价", () => {
    const prices = new Map<number, RecycleDisplayPrice>([
      [1, { kind: "base", amount: 24 }],
      [2, { kind: "base", amount: 0 }],
      [3, { kind: "creatureStars", amounts: [20, 22, 26] }],
      [5, { kind: "creatureStars", amounts: [24, 26, 31] }],
    ]);
    expect(ids(recipeCandidateQuery("", "price-asc", (id) => prices.get(id))(candidates))).toEqual([
      2, 3, 1, 5, 4,
    ]);
    expect(ids(recipeCandidateQuery("", "price-desc", (id) => prices.get(id))(candidates))).toEqual(
      [5, 3, 1, 2, 4],
    );
  });
});

function conditionText(tokens: RecipeConditionToken[]): string {
  return tokens.map((token) => (token.kind === "tag" ? token.label : token.value)).join(" ");
}

describe("dish recipe presentation", () => {
  it("保留指定食材的槽号和正式物品，隐藏未收录的食材", () => {
    const listed = ingredient(7, false);
    expect(
      buildDishRecipeSlots(
        [
          { kind: "item", position: 3, itemId: 7 },
          { kind: "item", position: 4, itemId: 8 },
        ],
        tagLabels,
        new Map([[7, listed]]),
      ),
    ).toEqual([
      { kind: "item", position: 3, item: listed },
      { kind: "item", position: 4, item: null },
    ]);
  });
  it("creates readable tokens while preserving nested boolean grouping", () => {
    const [view] = buildDishRecipeSlots(
      [
        slot(
          {
            kind: "all",
            terms: [
              {
                kind: "any",
                terms: [
                  { kind: "tag", tagId: 10 },
                  { kind: "tag", tagId: 20 },
                ],
              },
              { kind: "tag", tagId: 30 },
            ],
          },
          [1],
        ),
      ],
      tagLabels,
      new Map(),
    );

    if (view?.kind !== "tags") throw new Error("Expected tag slot");
    expect(conditionText(view.conditionTokens)).toBe("( 蔬菜 或 紫色 ) 且 未收录类别");
    expect(view?.conditionTokens.at(-1)).toMatchObject({ kind: "tag", resolved: false });
  });

  it("uses resolved itemIds as authoritative candidates and preserves their source order", () => {
    const items = new Map(
      [ingredient(3), ingredient(1), ingredient(2, false), ingredient(4)].map((item) => [
        item.id,
        item,
      ]),
    );
    const [view] = buildDishRecipeSlots(
      [slot({ kind: "tag", tagId: 10 }, [3, 1, 3, 999, 2])],
      tagLabels,
      items,
    );

    if (view?.kind !== "tags") throw new Error("Expected tag slot");
    expect(view.candidates.map((item) => item.id)).toEqual([3, 1, 2]);
    expect(conditionText(view!.conditionTokens)).toBe("蔬菜");
  });

  it("keeps empty candidate lists and returns no slots for dishes without recipes", () => {
    const views = buildDishRecipeSlots(
      [slot({ kind: "tag", tagId: 10 }, [])],
      tagLabels,
      new Map(),
    );
    expect(views).toMatchObject([{ kind: "tags", candidates: [] }]);
    expect(buildDishRecipeSlots([], tagLabels, new Map())).toEqual([]);
  });
});
