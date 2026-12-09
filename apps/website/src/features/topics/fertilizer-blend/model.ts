import { fertilizerEffects, type FertilizerBlend } from "@loomix/schema/fertilizer-blend";
import { z } from "zod";

export const fertilizerEffectLabels = { yield: "生长", vigor: "健壮", maturity: "发育" } as const;
export const fertilizerBlendSearch = z.object({
  itemId: z.int().positive().optional().catch(undefined),
  rank: z.int().min(0).max(4).optional().catch(undefined),
});
export type FertilizerBlendSearch = z.infer<typeof fertilizerBlendSearch>;
export type Ingredient = FertilizerBlend["ingredients"][number];
export type IngredientSelection = { itemId: number; rank: number; count: number };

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
  const index = items.findIndex(({ itemId, rank }) => itemId === item.itemId && rank === item.rank);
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
  if (search.itemId === undefined || search.rank === undefined) return;
  const { itemId, rank } = search;
  if (index.ingredients.get(itemId)?.variants.some((variant) => variant.rank === rank))
    return { itemId, rank, count: 1 };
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
    const variant = index.ingredients
      .get(item.itemId)
      ?.variants.find(({ rank }) => rank === item.rank);
    if (!variant) return null;
    score += variant.score * item.count;
    for (const effect of fertilizerEffects) effects[effect] += variant.effects[effect] * item.count;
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
