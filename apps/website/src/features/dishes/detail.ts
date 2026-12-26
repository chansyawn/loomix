import { entrySummary } from "@/features/omnidex/data/entry";
import { withCardAliases } from "@/features/omnidex/cards/data";
import { ingredientExpressionTagIds, recipeSlotItemIds } from "@loomix/schema/catalog";
import { notFound } from "@tanstack/react-router";
import type { DishesData } from "./data";
import type { DishView as View } from "./search";
import type { IngredientItem } from "@/features/omnidex/data/entry";

export type RecipeIngredient = Pick<
  IngredientItem,
  "id" | "name" | "aliases" | "image" | "rarity" | "browsable"
>;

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
        const { name, aliases, image, rarity, browsable } = ingredient;
        return [[id, { id, name, aliases, image, rarity, browsable }] as const];
      }),
    );
    return {
      kind: "item" as const,
      record: item,
      recipeTags,
      ingredientItemsById,
    };
  }
  const series = data.series.find((row) => row.id === id);
  if (!series) throw notFound();
  const items = new Map(data.items.map((item) => [item.id, item]));
  return {
    kind: "series" as const,
    record: series,
    items:
      series.dishIds === null
        ? null
        : series.dishIds.map((dishId) => {
            const dish = items.get(dishId)!;
            return withCardAliases(entrySummary(dish), dish.recipeItems);
          }),
  };
}

export type DishesDetail = ReturnType<typeof dishesDetail>;
