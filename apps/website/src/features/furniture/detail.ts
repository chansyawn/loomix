import { formatFurnitureSize } from "./size";
import { notFound } from "@tanstack/react-router";
import { cardSummary, imageSummary } from "../omnidex/data/entry";
import type { FurnitureDetailData } from "./data";
import type { View } from "./search";

export function parseFurnitureId(value: string): number {
  const id = Number(value);
  if (!/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(id)) throw notFound();
  return id;
}

export function furnitureDetail(data: FurnitureDetailData, view: View, id: number) {
  if (view === "items") {
    const item = data.items.find((row) => row.id === id);
    if (!item) throw notFound();
    return {
      kind: "item" as const,
      record: {
        ...imageSummary(item),
        furnitureType: item.furnitureType,
        size: item.size && formatFurnitureSize(item.size),
        inspoCards: item.inspoCards,
      },
      recipes: item.inspoCards.map((recipe) => {
        const craftingMaterials =
          recipe.craftingMaterials?.flatMap(({ itemId, quantity }) => {
            const item = data.ingredientItemsById?.get(itemId);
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
    record: imageSummary(set),
    items:
      set.componentIds === null ? null : set.componentIds.map((id) => cardSummary(items.get(id)!)),
  };
}

export type FurnitureDetail = ReturnType<typeof furnitureDetail>;
