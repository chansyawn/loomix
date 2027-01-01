import { createDishPriceCalculator } from "@loomix/game/dish-prices";
import type { Catalog, Item, SellPriceValue } from "@loomix/schema/catalog";
import type { DishPriceRange } from "@loomix/schema/website-resources";

type IngredientPrice = Extract<SellPriceValue, { kind: "ingredients" }>;

export type SellDisplayPrice =
  | Exclude<SellPriceValue, IngredientPrice>
  | (IngredientPrice & { range?: DishPriceRange });

export function baseSellAmount(price: Exclude<SellDisplayPrice, IngredientPrice>): number {
  return price.kind === "base" ? price.amount : price.amounts[0];
}

export function sellSortAmount(price: SellDisplayPrice | undefined, bound: "min" | "max") {
  if (price?.kind === "base") return price.amount;
  if (price?.kind === "creatureStars") {
    return bound === "min" ? Math.min(...price.amounts) : Math.max(...price.amounts);
  }
  return price?.range?.[bound];
}

export function createSellPricePresenter(catalog: Catalog) {
  const dishPrice = createDishPriceCalculator(catalog);
  return (price: SellPriceValue, item: Item | undefined): SellDisplayPrice => {
    if (price.kind !== "ingredients" || item?.kind !== "dish" || !item.cookingRecipe) return price;
    const range = dishPrice(item.cookingRecipe.slots);
    return range ? { ...price, range } : price;
  };
}
