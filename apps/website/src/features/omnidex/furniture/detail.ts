import { notFound } from "@tanstack/react-router";
import type { FurnitureDetailData } from "./data";
import { loadOmnidexIndexes } from "../data/load";
import { projectFurniture } from "./data";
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
      record: item,
      recipes: item.inspoCards.map((recipe) => {
        const materials =
          recipe.materials?.flatMap(({ itemId, quantity }) => {
            const item = data.ingredientItemsById?.get(itemId);
            return item ? [{ itemId, quantity, item }] : [];
          }) ?? null;
        return {
          id: recipe.id,
          name: recipe.name,
          materials,
          materialsIncomplete: materials !== null && materials.length !== recipe.materials?.length,
        };
      }),
    };
  }
  const set = data.sets.find((row) => row.id === id);
  if (!set) throw notFound();
  const items = new Map(data.items.map((item) => [item.id, item]));
  return {
    kind: "set" as const,
    record: set,
    items: set.componentIds === null ? null : set.componentIds.map((id) => items.get(id)!),
  };
}

export type FurnitureDetail = ReturnType<typeof furnitureDetail>;

export async function loadFurnitureDetail(view: View, value: string): Promise<FurnitureDetail> {
  const id = parseFurnitureId(value);
  const indexes = await loadOmnidexIndexes();
  const data = projectFurniture(indexes);
  return furnitureDetail(
    view === "sets"
      ? data
      : {
          ...data,
          ingredientItemsById: indexes.ingredientItemsById,
        },
    view,
    id,
  );
}
