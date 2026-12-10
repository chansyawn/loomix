import type { IngredientExpression } from "@loomix/schema/catalog";
import { recipeSlotItemIds } from "@loomix/schema/catalog";
import type { DishItem } from "../dishes/model";
import type { IngredientItem } from "../data/entry";
import { ingredientLeafTags as leafTagsOf, ingredientUsageTags } from "./tag-filter";
import type { IngredientTag, IngredientTagSource } from "./tag-source";

export type IngredientCondition = {
  position: number;
  label: string;
};
type DishSummary = Pick<DishItem, "id" | "name" | "image">;
export type IngredientDishMatch = { dish: DishSummary; conditions: IngredientCondition[] };
export type IngredientUsage = {
  tags: IngredientTag[];
  dishes: IngredientDishMatch[];
};
export type IngredientsData = {
  tagSource: IngredientTagSource;
  itemsById: ReadonlyMap<number, IngredientItem>;
  ingredientCandidatesByDishId: ReadonlyMap<number, number[]>;
  dishesByItemId: ReadonlyMap<number, IngredientDishMatch[]>;
};

type MatchIndex = Map<number, Map<number, IngredientDishMatch>>;

function addMatch(
  index: MatchIndex,
  id: number,
  dish: DishSummary,
  condition: IngredientCondition,
): void {
  let matches = index.get(id);
  if (!matches) {
    matches = new Map();
    index.set(id, matches);
  }
  const previous = matches.get(dish.id);
  if (previous) previous.conditions.push(condition);
  else matches.set(dish.id, { dish, conditions: [condition] });
}

function flattenIndex(index: MatchIndex): Map<number, IngredientDishMatch[]> {
  return new Map([...index].map(([id, matches]) => [id, [...matches.values()]]));
}

export function buildIngredientsData(view: {
  ingredientTagSource: IngredientTagSource;
  ingredientItemsById: ReadonlyMap<number, IngredientItem>;
  dishes: { items: readonly DishItem[] };
}): IngredientsData {
  const tagSource = view.ingredientTagSource;
  const itemsById = new Map<number, IngredientItem>();
  for (const id of tagSource.itemIds) {
    const item = view.ingredientItemsById.get(id);
    // 此视图只展示可浏览的关联物品，正式收录资格由共享契约另行定义。
    if (!item || item.browsable === false) continue;
    itemsById.set(id, item);
  }
  const byItem: MatchIndex = new Map();
  const ingredientCandidatesByDishId = new Map<number, Set<number>>();
  for (const dish of view.dishes.items) {
    const candidates = new Set<number>();
    const summary = { id: dish.id, name: dish.name, image: dish.image };
    for (const slot of dish.slots) {
      const tagLabel =
        slot.kind === "tags" ? ingredientConditionLabel(slot.expression, tagSource.byId) : null;
      for (const id of new Set(recipeSlotItemIds(slot))) {
        const item = view.ingredientItemsById.get(id);
        if (!item || item.browsable === false) continue;
        itemsById.set(id, item);
        addMatch(byItem, id, summary, { position: slot.position, label: tagLabel ?? item.name });
        candidates.add(id);
      }
    }
    if (candidates.size) ingredientCandidatesByDishId.set(dish.id, candidates);
  }
  return {
    tagSource,
    itemsById,
    ingredientCandidatesByDishId: new Map(
      [...ingredientCandidatesByDishId].map(([id, candidates]) => [id, [...candidates]]),
    ),
    dishesByItemId: flattenIndex(byItem),
  };
}

export type IngredientBrowseData = Pick<IngredientsData, "tagSource" | "itemsById"> & {
  recipeCounts: ReadonlyMap<number, number>;
};

export function projectIngredientBrowse({
  tagSource,
  itemsById,
  dishesByItemId,
}: IngredientsData): IngredientBrowseData {
  return {
    tagSource,
    itemsById,
    recipeCounts: new Map([...dishesByItemId].map(([id, dishes]) => [id, dishes.length])),
  };
}

export function ingredientUsage(data: IngredientsData, itemId: number): IngredientUsage | null {
  if (!data.itemsById.has(itemId)) return null;
  const tags = ingredientUsageTags(data.tagSource, itemId);
  const dishes = data.dishesByItemId.get(itemId) ?? [];
  return tags.length || dishes.length ? { tags, dishes } : null;
}

export function ingredientLeafTags(
  data: Pick<IngredientsData, "tagSource">,
  itemId: number,
): IngredientTag[] {
  return leafTagsOf(data.tagSource, itemId);
}

export function ingredientConditionLabel(
  expression: IngredientExpression,
  tags: ReadonlyMap<number, { name: string }>,
): string {
  if (expression.kind === "tag") return tags.get(expression.tagId)?.name ?? "未收录类别";
  const labels = expression.terms.map((term) => {
    const label = ingredientConditionLabel(term, tags);
    return term.kind !== "tag" && term.kind !== expression.kind ? `（${label}）` : label;
  });
  return labels.join(expression.kind === "all" ? " 且 " : " 或 ");
}
