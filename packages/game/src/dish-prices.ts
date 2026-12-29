import {
  recipeSlotItemIds,
  type Catalog,
  type RecipeSlot,
  type SellPrice,
} from "@loomix/schema/catalog";

type PriceRange = { min: number; max: number };

export function cookingMasteryRates(bonuses: readonly (number | null)[]) {
  // 配置中首档可留空，计价时按无加成计算。全程使用万分比，到成品总价才取整。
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

export function createDishPriceCalculator({
  sellPrices,
  cookingMastery,
}: Pick<Catalog, "sellPrices" | "cookingMastery">) {
  const masteryBonuses = cookingMastery.map((level) => level.saleBonusBasisPoints);
  const rates = cookingMasteryRates(masteryBonuses);
  let ingredientPrices: ReturnType<typeof indexIngredientPrices> | undefined;
  return (recipe: readonly RecipeSlot[]) => {
    if (!recipe.length || !rates.length) return;
    ingredientPrices ??= indexIngredientPrices(sellPrices);
    let partial = false;
    const slots: PriceRange[] = [];
    let min = 0;
    let max = 0;
    for (const slot of recipe) {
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
      // 任意一槽完全缺价时，没有一份完整配方可以计价。
      if (slotMin === Infinity) return;
      slots.push({ min: slotMin, max: slotMax });
      min += slotMin;
      max += slotMax;
    }
    return {
      min: Math.round((min * Math.min(...rates)) / 10_000),
      max: Math.round((max * Math.max(...rates)) / 10_000),
      partial,
      masteryBonuses,
      slots,
    };
  };
}
