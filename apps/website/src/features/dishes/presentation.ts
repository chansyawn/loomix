import { cardSubtitle } from "@/features/omnidex/display/display-values";
import { m } from "@/paraglide/messages.js";
import type { Choice } from "@/features/omnidex/filters/filter-types";
import type { DishItem } from "./model.ts";

export function tasteName(taste: NonNullable<DishItem["tastes"]>[number]) {
  return taste === "sweet" ? m.taste_sweet() : m.taste_salty();
}
export function formatTastes(tastes: DishItem["tastes"]): string | null {
  return tastes?.map(tasteName).join(" / ") ?? null;
}

export function dishCardAttributes(
  item: Pick<DishItem, "strength" | "difficulty">,
  difficultyFirst: boolean,
) {
  const strength = strengthText(item.strength);
  const difficulty = item.difficulty?.label;
  return difficultyFirst ? cardSubtitle(difficulty, strength) : cardSubtitle(strength, difficulty);
}

export function strengthText(strength: DishItem["strength"]): string | null {
  return strength === null ? null : m.dish_strength({ amount: strength });
}

export function effectValues(item: DishItem): Choice[] {
  return (
    item.effects?.flatMap((effect) =>
      effect.name ? [{ value: String(effect.effectId), label: effect.name }] : [],
    ) ?? []
  );
}

export function effectSummary(values: readonly Choice[]): string | null {
  return [...new Set(values.map(({ label }) => label))].join(" · ") || null;
}

export function unlockOption(item: DishItem): Choice | null {
  const label = dishUnlockLabel(item);
  if (!label) return null;
  const condition = item.unlockCondition;
  const value =
    condition === undefined
      ? "__missing"
      : condition === null
        ? "none"
        : condition.kind === "chefLevelGreaterOrEqual"
          ? "level-" + condition.level
          : "category-" + condition.categoryId;
  return { value, label };
}

export function unlockConditionLabel(condition: DishItem["unlockCondition"]): string {
  if (condition === undefined) return m.dish_unlock_unknown();
  if (condition === null) return m.dish_unlock_none();
  switch (condition.kind) {
    case "chefLevelGreaterOrEqual":
      return m.dish_unlock_level({ level: condition.level });
    case "learnCookRecipeInCategory":
      return m.dish_unlock_category();
  }
}

export function dishUnlockLabel(dish: DishItem): string | null {
  if (dish.chanceSource && dish.unlockCondition === null) return null;
  return unlockConditionLabel(dish.unlockCondition);
}

export function chanceSourceLabel(source: NonNullable<DishItem["chanceSource"]>): string {
  return m.dish_chance({
    level: source.minChefLevel,
    category: source.dishCategory,
    higher: source.increasedChanceAtChefLevel,
  });
}
