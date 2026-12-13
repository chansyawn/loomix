import { defineSort, sortRecords, type ListSort } from "@/features/wiki-pages/list-page/sort";
import { m } from "@/paraglide/messages.js";
import {
  fertilizerDisplayLevel,
  fertilizerEffects,
  type FertilizerBlend,
  type FertilizerEffect,
} from "@loomix/schema/fertilizer-blend";
import { z } from "zod";
import { queryChoices } from "@/features/wiki-pages/list-page/choice-query";

export const fertilizerEffectDescriptions = {
  yield: m.fertilizer_yield_description,
  vigor: m.fertilizer_vigor_description,
  maturity: m.fertilizer_maturity_description,
};

export const fertilizerEffectLabels = {
  get yield() {
    return m.fertilizer_yield();
  },
  get vigor() {
    return m.fertilizer_vigor();
  },
  get maturity() {
    return m.fertilizer_maturity();
  },
} as const;
export const fertilizerSearch = z.object({
  itemId: z.int().positive().optional().catch(undefined),
});
export type FertilizerSearch = z.infer<typeof fertilizerSearch>;
export type Ingredient = FertilizerBlend["ingredients"][number];
export type IngredientSelection = { itemId: number; count: number };

export type IngredientFilter = "" | FertilizerEffect;
export const ingredientSort = defineSort("points", "basePrice");
// “全部”页签下按三项效果点数之和比较，单项页签下只比较该项。
function ingredientPoints(effects: Ingredient["effects"], filter: IngredientFilter) {
  if (filter) return effects[filter];
  return fertilizerEffects.reduce((sum, effect) => sum + effects[effect], 0);
}

export function listIngredients<
  T extends { name: string; effects: Ingredient["effects"]; sellAmount: number | null },
>(
  items: readonly T[],
  { filter, sort, query }: { filter: IngredientFilter; sort: ListSort; query: string },
) {
  const { rows, counts } = queryChoices(items, { q: query }, filter, (item) =>
    fertilizerEffects.filter((effect) => item.effects[effect] > 0),
  );
  return {
    rows: sortRecords(rows, sort, {
      points: (item) => ingredientPoints(item.effects, filter),
      basePrice: (item) => item.sellAmount,
    }),
    counts,
  };
}

export function selectableLevels(data: FertilizerBlend) {
  return data.levels.map(({ displayLevel }) => displayLevel).sort((a, b) => a - b);
}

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

export function setIngredientCount(
  items: readonly IngredientSelection[],
  item: IngredientSelection,
  limit: number,
) {
  const index = items.findIndex(({ itemId }) => itemId === item.itemId);
  const available = limit - ingredientCount(items) + (items[index]?.count ?? 0);
  const count = Math.min(available, Math.max(0, Math.trunc(item.count)));
  if (!Number.isSafeInteger(count) || count <= 0) return items.filter((_, i) => i !== index);
  if (index < 0) return [...items, { ...item, count }];
  return items.map((entry, i) => (i === index ? { ...entry, count } : entry));
}

export function selectInitialIngredient(
  index: ReturnType<typeof indexFertilizer>,
  search: FertilizerSearch,
): IngredientSelection | undefined {
  const { itemId } = search;
  if (itemId !== undefined && index.ingredients.has(itemId)) return { itemId, count: 1 };
}

export function calculateFertilizer(
  data: FertilizerBlend,
  index: ReturnType<typeof indexFertilizer>,
  level: number,
  items: readonly IngredientSelection[],
) {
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
  const current = levelTier(data, level);
  const output = current?.output.find((entry) => entry.scorebar < score);
  const time = output
    ? (current?.time.find((entry) => output.max <= entry.max) ?? current?.time.at(-1))
    : undefined;
  for (const effect of fertilizerEffects)
    effects[effect] = Math.min(100, (effects[effect] * 100) / data.effectLimits[effect]);
  return { effects, output, minutes: time?.minutes ?? 0 };
}
