import {
  fertilizerEffects,
  type FertilizerBlend,
  type FertilizerEffect,
} from "@loomix/schema/fertilizer-blend";
import { z } from "zod";
import { createNameMatcher } from "@/features/name-search/matcher";

export const fertilizerEffectLabels = { yield: "生长", vigor: "健壮", maturity: "发育" } as const;
export const fertilizerBlendSearch = z.object({
  itemId: z.int().positive().optional().catch(undefined),
});
export type FertilizerBlendSearch = z.infer<typeof fertilizerBlendSearch>;
export type Ingredient = FertilizerBlend["ingredients"][number];
export type IngredientSelection = { itemId: number; count: number };

export type IngredientFilter = "all" | FertilizerEffect;
export const ingredientSorts = [
  { value: "default", label: "默认排序" },
  { value: "points-desc", label: "肥料点数从高到低" },
  { value: "points-asc", label: "肥料点数从低到高" },
  { value: "price-desc", label: "回收价从高到低" },
  { value: "price-asc", label: "回收价从低到高" },
] as const;
export type IngredientSort = (typeof ingredientSorts)[number]["value"];

// “全部”页签下按三项效果点数之和比较，单项页签下只比较该项。
export function ingredientPoints(ingredient: Ingredient, filter: IngredientFilter) {
  if (filter !== "all") return ingredient.effects[filter];
  return fertilizerEffects.reduce((sum, effect) => sum + ingredient.effects[effect], 0);
}

export function listIngredients<
  T extends { id: number; name: string; recycleAmount: number | null },
>(
  items: readonly T[],
  index: ReturnType<typeof indexFertilizerBlend>,
  { filter, sort, query }: { filter: IngredientFilter; sort: IngredientSort; query: string },
): T[] {
  const matchesName = createNameMatcher(query);
  const matched = items.flatMap((item) => {
    const ingredient = index.ingredients.get(item.id);
    if (!ingredient || !matchesName(item.name)) return [];
    if (filter !== "all" && ingredient.effects[filter] <= 0) return [];
    return [{ item, points: ingredientPoints(ingredient, filter) }];
  });
  if (sort === "default") return matched.map(({ item }) => item);
  const direction = sort.endsWith("desc") ? -1 : 1;
  const byPoints = sort.startsWith("points");
  // 缺少回收价的物品在两个方向下都排在最后。
  return [...matched]
    .sort((a, b) => {
      const left = byPoints ? a.points : a.item.recycleAmount;
      const right = byPoints ? b.points : b.item.recycleAmount;
      if (left === right) return 0;
      if (left === null) return 1;
      if (right === null) return -1;
      return (left - right) * direction;
    })
    .map(({ item }) => item);
}

// 客户端可达的种植能力等级。数据里超过最高显示等级的档位在游戏中无法达到，不提供选择。
export function selectableLevels(data: FertilizerBlend) {
  return data.levels
    .filter(({ level, displayLevel }) => level === displayLevel)
    .map(({ level }) => level);
}

// 该等级档位的产出上限。
export function levelOutputCap(data: FertilizerBlend, level: number) {
  const tier = data.levels.find((entry) => entry.level === level);
  return tier ? Math.max(...tier.output.map(({ max }) => max)) : undefined;
}

// 该等级新解锁的效果。
export function levelUnlockedEffects(data: FertilizerBlend, level: number) {
  return fertilizerEffects.filter((effect) => data.unlockLevels[effect] === level);
}

export function defaultLevel(data: FertilizerBlend) {
  return Math.max(...selectableLevels(data));
}

export function indexFertilizerBlend(data: FertilizerBlend) {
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
  index: ReturnType<typeof indexFertilizerBlend>,
  search: FertilizerBlendSearch,
): IngredientSelection | undefined {
  const { itemId } = search;
  if (itemId !== undefined && index.ingredients.has(itemId)) return { itemId, count: 1 };
}

export function calculateFertilizerBlend(
  data: FertilizerBlend,
  index: ReturnType<typeof indexFertilizerBlend>,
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
  const current = data.levels
    .filter((entry) => entry.level <= level)
    .reduce<FertilizerBlend["levels"][number] | undefined>(
      (best, entry) => (!best || entry.level > best.level ? entry : best),
      undefined,
    );
  const output = current?.output.find((entry) => entry.scorebar < score);
  const time = output
    ? (current?.time.find((entry) => output.max <= entry.max) ?? current?.time.at(-1))
    : undefined;
  for (const effect of fertilizerEffects)
    effects[effect] = Math.min(100, (effects[effect] * 100) / data.effectLimits[effect]);
  return { effects, output, minutes: time?.minutes ?? 0 };
}
