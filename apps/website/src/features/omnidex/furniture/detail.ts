import { notFound } from "@tanstack/react-router";
import type { FurnitureDetailData } from "./data";
import { loadOmnidexIndexes } from "../data/load";
import { projectPlants } from "../plants/data";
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
          ...recipe,
          sourceTrees: (data.sourceTreesByItemId?.get(recipe.id) ?? []).map((tree) => ({
            id: tree.id,
            name: tree.name,
            image: tree.image,
            sources: [
              ...new Set(
                tree.treeDrops
                  ?.filter((drop) => drop.itemId === recipe.id)
                  .map((drop) => drop.source),
              ),
            ],
          })),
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
          sourceTreesByItemId: projectPlants(indexes).sourceTreesByItemId,
        },
    view,
    id,
  );
}
