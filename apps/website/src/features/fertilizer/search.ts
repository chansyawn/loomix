import { stripSearchParams } from "@tanstack/react-router";
import { z } from "zod";
import type { FertilizerData } from "./data";
import type { IngredientSelection } from "@loomix/game/fertilizer";
import { selectableLevels } from "./model";

const ingredient = z.tuple([z.int().positive(), z.int().positive()]);
export const fertilizerSearchSchema = z.object({
  level: z.int().nonnegative().optional().catch(undefined),
  ingredients: z
    .array(ingredient.optional().catch(undefined))
    .catch([])
    .transform((entries) => entries.filter((entry) => entry !== undefined))
    .default([]),
});
export type FertilizerSearch = z.output<typeof fertilizerSearchSchema>;
export const fertilizerSearchMiddleware = stripSearchParams<FertilizerSearch>(
  fertilizerSearchSchema.parse({}),
);

export function resolveFertilizerSearch(
  { blend, index }: Pick<FertilizerData, "blend" | "index">,
  search: FertilizerSearch,
) {
  const levels = selectableLevels(blend);
  const defaultLevel = levels.at(-1);
  const level = levels.find((value) => value === search.level) ?? defaultLevel;
  const selected: IngredientSelection[] = [];
  const seen = new Set<number>();
  let remaining = blend.maxIngredients;
  for (const [itemId, count] of search.ingredients) {
    if (!index.ingredients.has(itemId) || seen.has(itemId) || count > remaining) continue;
    selected.push({ itemId, count });
    seen.add(itemId);
    remaining -= count;
  }
  return { levels, defaultLevel, level, selected };
}

export function fertilizerSearchFor(
  selected: readonly IngredientSelection[],
  level?: number,
): FertilizerSearch {
  return { level, ingredients: selected.map(({ itemId, count }) => [itemId, count]) };
}
