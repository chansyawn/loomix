import {
  recipeSlotItemIds,
  type Item,
  type SellPrice,
  type SellPriceValue,
} from "@loomix/schema/catalog";

type PriceRange = { min: number; max: number };
type DishPriceEstimate = PriceRange & { slots: PriceRange[] };
type IngredientPrice = Extract<SellPriceValue, { kind: "ingredients" }>;

export type SellDisplayPrice =
  | Exclude<SellPriceValue, IngredientPrice>
  | (IngredientPrice & { estimate?: DishPriceEstimate });

export function baseSellAmount(price: Exclude<SellDisplayPrice, IngredientPrice>): number {
  return price.kind === "base" ? price.amount : price.amounts[0];
}

export function sellSortAmount(price: SellDisplayPrice | undefined, bound: keyof PriceRange) {
  if (price?.kind === "base") return price.amount;
  if (price?.kind === "creatureStars") {
    return bound === "min" ? Math.min(...price.amounts) : Math.max(...price.amounts);
  }
  return price?.estimate?.[bound];
}

export const cookingMasteryMultipliers = [1, 1.1, 1.15, 1.2] as const;
const [minCookingMasteryMultiplier, , , maxCookingMasteryMultiplier] = cookingMasteryMultipliers;

function indexIngredientPrices(records: readonly SellPrice[]) {
  const prices = new Map<number, PriceRange>();
  for (const { shopId, itemId, price } of records) {
    if (shopId !== "glennsGoods") continue;
    if (price.kind === "base") {
      prices.set(itemId, { min: price.amount, max: price.amount });
    } else if (price.kind === "creatureStars") {
      prices.set(itemId, { min: Math.min(...price.amounts), max: Math.max(...price.amounts) });
    }
  }
  return prices;
}

export function createSellPricePresenter(records: readonly SellPrice[]) {
  let ingredientPrices: ReturnType<typeof indexIngredientPrices> | undefined;
  return (price: SellPriceValue, item: Item | undefined): SellDisplayPrice => {
    if (
      price.kind !== "ingredients" ||
      item?.kind !== "dish" ||
      !item.cookingRecipe?.slots.length
    ) {
      return price;
    }

    ingredientPrices ??= indexIngredientPrices(records);
    const slots: PriceRange[] = [];
    let min = 0;
    let max = 0;
    for (const slot of item.cookingRecipe.slots) {
      let slotMin = Infinity;
      let slotMax = 0;
      for (const id of recipeSlotItemIds(slot)) {
        const range = ingredientPrices.get(id);
        if (!range) continue;
        slotMin = Math.min(slotMin, range.min);
        slotMax = Math.max(slotMax, range.max);
      }
      if (slotMin === Infinity) return price;
      slots.push({ min: slotMin, max: slotMax });
      min += slotMin;
      max += slotMax;
    }

    return {
      ...price,
      estimate: {
        min: Math.round(min * minCookingMasteryMultiplier),
        max: Math.round(max * maxCookingMasteryMultiplier),
        slots,
      },
    };
  };
}
