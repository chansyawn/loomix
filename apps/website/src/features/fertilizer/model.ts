import { ingredientCount, type IngredientSelection } from "@loomix/game/fertilizer";
import { defineSort, sortRecords, type ListSort } from "@/features/wiki-pages/list-page/sort";
import { m } from "@/paraglide/messages.js";
import {
  fertilizerEffects,
  type FertilizerBlend,
  type FertilizerEffect,
} from "@loomix/schema/fertilizer-blend";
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
export type Ingredient = FertilizerBlend["ingredients"][number];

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
