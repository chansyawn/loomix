import { formatFurnitureSize } from "./size";
import { notFound } from "@tanstack/react-router";
import { entrySummary } from "@/features/omnidex/data/entry";
import type { FurnitureDetailData } from "./data";
import type { View } from "./search";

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
      recipes: item.inspoCards.map((recipe) => {
        const craftingMaterials =
          recipe.craftingMaterials?.flatMap(({ itemId, quantity }) => {
            const item = data.ingredientItemsById.get(itemId);
            return item ? [{ itemId, quantity, item }] : [];
          }) ?? null;
        return {
          id: recipe.id,
          name: recipe.name,
          craftingMaterials,
          craftingMaterialsIncomplete:
            craftingMaterials !== null &&
            craftingMaterials.length !== recipe.craftingMaterials?.length,
        };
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
        const [card] = item.inspoCards;
        if (item.inspoCards.length !== 1 || !card) return entrySummary(item);
        const source = data.ingredientItemsById.get(card.id);
        if (source?.card?.kind !== "inspoCard" || source.card.targetId !== id)
          throw new Error(`套组 ${set.id} 的家具 ${id} 缺少对应创想卡：${card.id}`);
        return {
          ...entrySummary(item),
          inspoCard: { ...entrySummary(source), card: source.card },
        };
      }) ?? null,
  };
}

export type FurnitureDetail = ReturnType<typeof furnitureDetail>;
