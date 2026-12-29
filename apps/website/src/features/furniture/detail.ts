import { formatFurnitureSize } from "./size";
import { notFound } from "@tanstack/react-router";
import { entrySummary, type EntrySummary } from "@/features/omnidex/data/entry";
import { withCardAliases, type InspoCardView } from "@/features/omnidex/cards/data";
import type { FurnitureDetailData } from "./data";
import type { View } from "./search";

export function furnitureMember(
  item: EntrySummary,
  cards: readonly InspoCardView[],
  items: FurnitureDetailData["ingredientItemsById"],
) {
  const summary = entrySummary(item);
  if (cards.length !== 1) return withCardAliases(summary, cards);
  const source = items.get(cards[0].id);
  if (source?.card?.kind !== "inspoCard" || source.card.targetId !== item.id)
    throw new Error(`家具 ${item.id} 缺少对应创想卡：${cards[0].id}`);
  return { ...summary, inspoCard: { ...entrySummary(source), card: source.card } };
}

export function furnitureDetail(data: FurnitureDetailData, view: View, id: number) {
  if (view === "items") {
    const item = data.items.find((row) => row.id === id);
    if (!item) throw notFound();
    return {
      kind: "item" as const,
      record: {
        ...entrySummary(item),
        furnitureType: item.furnitureType,
        size: item.size && formatFurnitureSize(item.size),
        inspoCards: item.inspoCards,
      },
      recipes: item.inspoCards.flatMap((recipe) => {
        if (recipe.craftingMaterials === null) return [];
        const craftingMaterials = recipe.craftingMaterials.flatMap(({ itemId, quantity }) => {
          const item = data.ingredientItemsById.get(itemId);
          return item ? [{ itemId, quantity, item }] : [];
        });
        const craftingMaterialsIncomplete =
          craftingMaterials.length !== recipe.craftingMaterials.length;
        if (craftingMaterialsIncomplete && !craftingMaterials.length) return [];
        return [
          { id: recipe.id, name: recipe.name, craftingMaterials, craftingMaterialsIncomplete },
        ];
      }),
    };
  }
  const set = data.sets.find((row) => row.id === id);
  if (!set) throw notFound();
  const items = new Map(data.items.map((item) => [item.id, item]));
  return {
    kind: "set" as const,
    record: entrySummary(set),
    items:
      set.componentIds?.map((id) => {
        const item = items.get(id)!;
        return furnitureMember(item, item.inspoCards, data.ingredientItemsById);
      }) ?? null,
  };
}

export type FurnitureDetail = ReturnType<typeof furnitureDetail>;
