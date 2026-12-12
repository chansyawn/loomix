import { m } from "@/paraglide/messages.js";
import { getLocale } from "@/paraglide/runtime.js";
import type { IngredientExpression, RecipeSlot } from "@loomix/schema/catalog";
import { createNameMatcher } from "@/features/name-search/matcher";
import type { RecycleDisplayPrice } from "@/features/shops/recycle-price";
import { recycleSortAmount } from "@/features/shops/recycle-price";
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

export const recipeCandidateSortOptions = {
  original: m.source_order,
  "quality-asc": m.sort_quality_asc,
  "quality-desc": m.sort_quality_desc,
  "name-asc": m.sort_pinyin_asc,
  "name-desc": m.sort_pinyin_desc,
  "price-asc": m.sort_recycle_asc,
  "price-desc": m.sort_recycle_desc,
};
export type RecipeCandidateSort = keyof typeof recipeCandidateSortOptions;

const byName = () => new Intl.Collator(getLocale(), { collation: "pinyin", numeric: true });

export function recipeCandidateQuery(
  keyword: string,
  sort: RecipeCandidateSort,
  priceFor: (id: number) => RecycleDisplayPrice | undefined,
) {
  const search = keyword.trim();
  const matches = createNameMatcher(search);
  const descending = sort.endsWith("-desc");
  const direction = descending ? -1 : 1;
  const compare = byName().compare;
  const compareName = (a: RecipeIngredient, b: RecipeIngredient) => compare(a.name, b.name);
  const amount = (item: RecipeIngredient) =>
    sort.startsWith("quality")
      ? item.quality
      : recycleSortAmount(priceFor(item.id), descending ? "max" : "min");

  return <T extends RecipeIngredient>(candidates: readonly T[]) => {
    const found = search ? candidates.filter(({ name }) => matches(name)) : candidates;
    if (sort === "original") return found;
    if (sort.startsWith("name")) {
      return [...found].sort((a, b) => direction * compareName(a, b) || a.id - b.id);
    }
    return found
      .map((item) => ({ item, value: amount(item) }))
      .sort((a, b) => {
        const byAmount =
          a.value == null || b.value == null
            ? Number(a.value == null) - Number(b.value == null)
            : direction * (a.value - b.value);
        return byAmount || compareName(a.item, b.item) || a.item.id - b.item.id;
      })
      .map(({ item }) => item);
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
