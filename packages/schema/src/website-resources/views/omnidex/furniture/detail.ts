import type { FurnitureDetailData } from "./data.ts";
type View = "items" | "sets";

export function furnitureDetail(data: FurnitureDetailData, view: View, id: number) {
  if (view === "items") {
    const item = data.items.find((row) => row.id === id);
    if (!item) throw new Error(`Missing detail record ${id}`);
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
  if (!set) throw new Error(`Missing detail record ${id}`);
  const items = new Map(data.items.map((item) => [item.id, item]));
  return {
    kind: "set" as const,
    record: set,
    items: set.componentIds === null ? null : set.componentIds.map((id) => items.get(id)!),
  };
}

export type FurnitureDetail = ReturnType<typeof furnitureDetail>;
