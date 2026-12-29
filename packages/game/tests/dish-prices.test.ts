import { expect, test } from "vite-plus/test";
import type { RecipeSlot, SellPrice, SellPriceValue } from "@loomix/schema/catalog";
import { createDishPriceCalculator } from "../src/dish-prices.ts";

function glennsSell(itemId: number, price: SellPriceValue): SellPrice {
  return {
    id: `glennsGoods:${itemId}`,
    shopId: "glennsGoods",
    itemId,
    currencyItemId: 200002,
    price,
  };
}

const sellPrices = [
  glennsSell(1, { kind: "base", amount: 5 }),
  glennsSell(2, { kind: "creatureStars", amounts: [10, 11, 13] }),
  {
    id: "neighborWardrobe:3",
    itemId: 3,
    shopId: "neighborWardrobe" as const,
    currencyItemId: 200014,
    price: { kind: "base" as const, amount: 500 },
  },
];
const cookingMastery = [
  { id: 1, saleBonusBasisPoints: null },
  { id: 2, saleBonusBasisPoints: 1000 },
];
const first: RecipeSlot = { position: 1, kind: "item", itemId: 1 };
const choices = (itemIds: number[]): RecipeSlot => ({
  position: 2,
  kind: "tags",
  expression: { kind: "tag", tagId: 1 },
  itemIds,
});

test("按食材槽计算，重复用料先合计再取整，生物采用各星级价格", () => {
  const range = createDishPriceCalculator({ sellPrices, cookingMastery });
  expect(range([first, choices([1])])).toMatchObject({ min: 10, max: 11, partial: false });
  expect(range([first, choices([2])])).toEqual({
    min: 15,
    max: 20,
    partial: false,
    masteryBonuses: [null, 1000],
    slots: [
      { min: 5, max: 5 },
      { min: 10, max: 13 },
    ],
  });
});

test("其他商店的报价不补缺价，缺整槽、配方或熟练度时不提供范围", () => {
  const range = createDishPriceCalculator({ sellPrices, cookingMastery });
  expect(range([first, choices([2, 3])])).toMatchObject({ min: 15, max: 20, partial: true });
  expect(range([first, choices([3])])).toBeUndefined();
  expect(range([first, choices([])])).toBeUndefined();
  expect(range([])).toBeUndefined();
  expect(createDishPriceCalculator({ sellPrices, cookingMastery: [] })([first])).toBeUndefined();
});
