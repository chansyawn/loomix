import { ingredientExpressionTagIds, recipeSlotItemIds } from "@loomix/schema/catalog";
import { notFound } from "@tanstack/react-router";
import type { DishesData } from "./data";
import { loadDishes } from "./data";
import { indexMembership } from "../data/membership";
import type { DishView as View } from "./search";
import type { IngredientItem } from "../data/entry";

export type RecipeIngredient = Pick<
  IngredientItem,
  "id" | "name" | "image" | "quality" | "browsable"
>;

export function parseDishId(value: string): number {
  const id = Number(value);
  if (!/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(id)) throw notFound();
  return id;
}

export function dishesDetail(data: DishesData, view: View, id: number) {
  if (view === "items") {
    const item = data.items.find((row) => row.id === id);
    if (!item) throw notFound();
    const tagIds = new Set(
      item.slots.flatMap((slot) =>
        slot.kind === "tags" ? ingredientExpressionTagIds(slot.expression) : [],
      ),
    );
    const ingredientIds = new Set(item.slots.flatMap(recipeSlotItemIds));
    const recipeTags = new Map([...data.ingredientTagSource.byId].filter(([id]) => tagIds.has(id)));
    const ingredientItemsById = new Map<number, RecipeIngredient>(
      [...ingredientIds].flatMap((id) => {
        const ingredient = data.ingredientItemsById.get(id);
        if (!ingredient) return [];
        const { name, image, quality, browsable } = ingredient;
        return [[id, { id, name, image, quality, browsable }] as const];
      }),
    );
    return {
      kind: "item" as const,
      record: item,
      recipeTags,
      ingredientItemsById,
      series: indexMembership(data.series, (group) => group.dishIds).get(id) ?? [],
      hasUnconfirmedSeriesMembership: data.series.some((group) => group.dishIds === null),
    };
  }
  const series = data.series.find((row) => row.id === id);
  if (!series) throw notFound();
  const items = new Map(data.items.map((item) => [item.id, item]));
  return {
    kind: "series" as const,
    record: series,
    items: series.dishIds === null ? null : series.dishIds.map((dishId) => items.get(dishId)!),
  };
}

export type DishesDetail = ReturnType<typeof dishesDetail>;

export async function loadDishesDetail(view: View, value: string): Promise<DishesDetail> {
  const id = parseDishId(value);
  return dishesDetail(await loadDishes(), view, id);
}
