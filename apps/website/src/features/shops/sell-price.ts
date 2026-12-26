import {
  recipeSlotItemIds,
  type Catalog,
  type Item,
  type SellPrice,
  type SellPriceValue,
} from "@loomix/schema/catalog";
import type { DishPriceEstimate } from "@loomix/schema/website-resources";

type PriceRange = { min: number; max: number };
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

export function cookingMasteryRates(bonuses: DishPriceEstimate["masteryBonuses"]) {
  // 配置中首档可留空，推算时按无加成计算。全程使用万分比，到成品总价才取整。
  return bonuses.map((bonus) => 10_000 + (bonus ?? 0));
}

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

export function createSellPricePresenter({ sellPrices, cookingMastery }: Catalog) {
  const masteryBonuses = cookingMastery.map((level) => level.saleBonusBasisPoints);
  const rates = cookingMasteryRates(masteryBonuses);
  let ingredientPrices: ReturnType<typeof indexIngredientPrices> | undefined;
  return (price: SellPriceValue, item: Item | undefined): SellDisplayPrice => {
    if (
      price.kind !== "ingredients" ||
      item?.kind !== "dish" ||
      !item.cookingRecipe?.slots.length ||
      !rates.length
    ) {
      return price;
    }

    ingredientPrices ??= indexIngredientPrices(sellPrices);
    let partial = false;
    const slots: PriceRange[] = [];
    let min = 0;
    let max = 0;
    for (const slot of item.cookingRecipe.slots) {
      let slotMin = Infinity;
      let slotMax = 0;
      for (const id of recipeSlotItemIds(slot)) {
        const range = ingredientPrices.get(id);
        if (!range) {
          partial = true;
          continue;
        }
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
        min: Math.round((min * Math.min(...rates)) / 10_000),
        max: Math.round((max * Math.max(...rates)) / 10_000),
        partial,
        masteryBonuses,
        slots,
      },
    };
  };
}
