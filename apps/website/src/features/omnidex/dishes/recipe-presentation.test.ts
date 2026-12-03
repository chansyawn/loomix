import type { IngredientExpression, RecipeSlot } from "@loomix/schema/catalog";
import { describe, expect, it } from "vite-plus/test";
import type { IngredientItem } from "@loomix/schema/website-views/omnidex/data/entry";
import {
  buildDishRecipeSlots,
  type RecipeConditionToken,
} from "@loomix/schema/website-views/omnidex/dishes/recipe-presentation";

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
    quality: null,
    catalogCategory: "plants",
    browsable,
  };
}

const slot = (expression: IngredientExpression, itemIds: number[]): RecipeSlot => ({
  kind: "tags",
  position: 1,
  expression,
  itemIds,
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
