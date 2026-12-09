import {
  recipeSlotItemIds,
  type Item,
  type RecyclePrice,
  type RecyclePriceValue,
} from "@loomix/schema/catalog";

type PriceRange = { min: number; max: number };
type DishPriceEstimate = PriceRange & { slots: PriceRange[] };
type IngredientPrice = Extract<RecyclePriceValue, { kind: "ingredients" }>;

export type RecycleDisplayPrice =
  | Exclude<RecyclePriceValue, IngredientPrice>
  | (IngredientPrice & { estimate?: DishPriceEstimate });

export function baseRecycleAmount(price: Exclude<RecycleDisplayPrice, IngredientPrice>): number {
  return price.kind === "base" ? price.amount : price.amounts[0];
}

export function recycleSortAmount(price: RecycleDisplayPrice | undefined, bound: keyof PriceRange) {
  if (price?.kind === "base") return price.amount;
  if (price?.kind === "creatureStars") {
    return bound === "min" ? Math.min(...price.amounts) : Math.max(...price.amounts);
  }
  return price?.estimate?.[bound];
}

export const cookingMasteryMultipliers = [1, 1.1, 1.15, 1.2] as const;
const [minCookingMasteryMultiplier, , , maxCookingMasteryMultiplier] = cookingMasteryMultipliers;

function indexIngredientPrices(records: readonly RecyclePrice[]) {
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

export function createRecyclePricePresenter(records: readonly RecyclePrice[]) {
  let ingredientPrices: ReturnType<typeof indexIngredientPrices> | undefined;
  return (price: RecyclePriceValue, item: Item | undefined): RecycleDisplayPrice => {
    if (price.kind !== "ingredients" || item?.kind !== "dish" || !item.cooking?.slots.length) {
      return price;
    }

    ingredientPrices ??= indexIngredientPrices(records);
    const slots: PriceRange[] = [];
    let min = 0;
    let max = 0;
    for (const slot of item.cooking.slots) {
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
