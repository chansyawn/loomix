import type { DishesData } from "./data.ts";
import { indexMembership } from "../data/membership.ts";
import { buildDishRecipeSlots } from "./recipe-presentation.ts";
type View = "items" | "series";

export function dishesDetail(data: DishesData, view: View, id: number) {
  const ingredientTagSource = data.ingredientTagSource;
  const ingredientItemsById = data.ingredientItemsById;
  if (view === "items") {
    const item = data.items.find((row) => row.id === id);
    if (!item) throw new Error(`Missing detail record ${id}`);
    return {
      kind: "item" as const,
      record: item,
      slots: buildDishRecipeSlots(item.slots, ingredientTagSource.byId, ingredientItemsById),
      series: indexMembership(data.series, (group) => group.dishIds).get(id) ?? [],
      hasUnconfirmedSeriesMembership: data.series.some((group) => group.dishIds === null),
    };
  }
  const series = data.series.find((row) => row.id === id);
  if (!series) throw new Error(`Missing detail record ${id}`);
  const items = new Map(data.items.map((item) => [item.id, item]));
  return {
    kind: "series" as const,
    record: series,
    items: series.dishIds === null ? null : series.dishIds.map((dishId) => items.get(dishId)!),
  };
}

export type DishesDetail = ReturnType<typeof dishesDetail>;
