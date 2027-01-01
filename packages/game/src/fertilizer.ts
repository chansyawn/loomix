import {
  fertilizerDisplayLevel,
  fertilizerEffects,
  type FertilizerBlend,
  type FertilizerEffect,
} from "@loomix/schema/fertilizer-blend";

export type IngredientSelection = { itemId: number; count: number };

function levelTier(data: FertilizerBlend, displayLevel: number) {
  return data.levels.find((entry) => entry.displayLevel === displayLevel);
}

// 该等级档位的产出上限。
export function levelOutputCap(data: FertilizerBlend, level: number) {
  const tier = levelTier(data, level);
  return tier?.output.length ? Math.max(...tier.output.map(({ max }) => max)) : undefined;
}

export function effectUnlockLevel(data: FertilizerBlend, effect: FertilizerEffect) {
  return fertilizerDisplayLevel(data.unlockLevels[effect]);
}

// 该等级新解锁的效果。
export function levelUnlockedEffects(data: FertilizerBlend, level: number) {
  return fertilizerEffects.filter((effect) => effectUnlockLevel(data, effect) === level);
}

export function indexFertilizer(data: FertilizerBlend) {
  return {
    ingredients: new Map(data.ingredients.map((entry) => [entry.itemId, entry])),
  };
}

export function ingredientCount(items: readonly IngredientSelection[]) {
  return items.reduce((sum, item) => sum + item.count, 0);
}

export function calculateFertilizer(
  data: FertilizerBlend,
  index: ReturnType<typeof indexFertilizer>,
  level: number,
  items: readonly IngredientSelection[],
) {
  const current = levelTier(data, level);
  if (!current) return null;
  let score = 0;
  const effects = { yield: 0, vigor: 0, maturity: 0 };
  let count = 0;
  for (const item of items) {
    if (!Number.isSafeInteger(item.count) || item.count <= 0) return null;
    count += item.count;
    if (count > data.maxIngredients) return null;
    const ingredient = index.ingredients.get(item.itemId);
    if (!ingredient) return null;
    score += ingredient.score * item.count;
    for (const effect of fertilizerEffects)
      effects[effect] += ingredient.effects[effect] * item.count;
  }
  // 预览按降序匹配，分数正好落在门槛上时仍用较低一档。
  const output = current.output.find((entry) => entry.scorebar < score);
  const time = output ? current.time.find((entry) => output.max <= entry.max) : undefined;
  for (const effect of fertilizerEffects)
    effects[effect] = Math.min(100, (effects[effect] * 100) / data.effectLimits[effect]);
  return { effects, output, minutes: time?.minutes };
}
