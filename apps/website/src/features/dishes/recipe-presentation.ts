import { defineSort, sortRecords, type ListSort } from "@/features/wiki-pages/list-page/sort";
import { m } from "@/paraglide/messages.js";

import type { IngredientExpression, RecipeSlot } from "@loomix/schema/catalog";
import { createNameMatcher } from "@/features/name-search/matcher";
import type { SellDisplayPrice } from "@/features/shops/sell-price";
import { sellSortAmount } from "@/features/shops/sell-price";
import type { RecipeIngredient } from "./detail";

export type RecipeConditionToken =
  | {
      kind: "tag";
      tagId: number;
      label: string;
      resolved: boolean;
    }
  | { kind: "operator"; value: string }
  | { kind: "punctuation"; value: "(" | ")" };

export type DishTagsSlotView = {
  kind: "tags";
  position: number;
  conditionTokens: RecipeConditionToken[];
  candidates: RecipeIngredient[];
};
export type DishRecipeSlotView =
  | DishTagsSlotView
  | { kind: "item"; position: number; item: RecipeIngredient | null };

export const recipeCandidateSort = defineSort("rarity", "name", "price");
export function recipeCandidateQuery(
  keyword: string,
  sort: ListSort,
  priceFor: (id: number) => SellDisplayPrice | undefined,
) {
  const search = keyword.trim();
  const matches = createNameMatcher(search);
  return <T extends RecipeIngredient>(candidates: readonly T[]) => {
    if (!search && sort === "original") return candidates;
    const found = search ? candidates.filter(matches) : [...candidates];
    return sortRecords(found, sort, {
      price: (item) => sellSortAmount(priceFor(item.id), sort === "price-desc" ? "max" : "min"),
    });
  };
}

function appendConditionTokens(
  expression: IngredientExpression,
  tags: ReadonlyMap<number, { name: string }>,
  tokens: RecipeConditionToken[],
  wrapComposite: boolean,
): void {
  if (expression.kind === "tag") {
    const category = tags.get(expression.tagId);
    tokens.push({
      kind: "tag",
      tagId: expression.tagId,
      label: category?.name ?? m.unknown_category(),
      resolved: category !== undefined,
    });
    return;
  }

  if (wrapComposite) tokens.push({ kind: "punctuation", value: "(" });
  expression.terms.forEach((term, index) => {
    if (index > 0)
      tokens.push({
        kind: "operator",
        value: expression.kind === "all" ? m.operator_and() : m.operator_or(),
      });
    appendConditionTokens(term, tags, tokens, term.kind !== "tag");
  });
  if (wrapComposite) tokens.push({ kind: "punctuation", value: ")" });
}

function conditionTokens(
  expression: IngredientExpression,
  tags: ReadonlyMap<number, { name: string }>,
): RecipeConditionToken[] {
  const tokens: RecipeConditionToken[] = [];
  appendConditionTokens(expression, tags, tokens, false);
  return tokens;
}

function candidateItems(
  itemIds: readonly number[],
  items: ReadonlyMap<number, RecipeIngredient>,
): RecipeIngredient[] {
  return [...new Set(itemIds)].flatMap((id) => {
    const item = items.get(id);
    return item ? [item] : [];
  });
}

export function buildDishRecipeSlots(
  slots: readonly RecipeSlot[],
  tags: ReadonlyMap<number, { name: string }>,
  items: ReadonlyMap<number, RecipeIngredient>,
): DishRecipeSlotView[] {
  return slots.map((slot) => {
    if (slot.kind === "item") {
      return { kind: "item", position: slot.position, item: items.get(slot.itemId) ?? null };
    }
    return {
      kind: "tags",
      position: slot.position,
      conditionTokens: conditionTokens(slot.expression, tags),
      candidates: candidateItems(slot.itemIds, items),
    };
  });
}
