import type { FlowerBreedingSeries } from "./model";

export type Flower = FlowerBreedingSeries["members"][number];
type Recipe = FlowerBreedingSeries["recipes"][number];

export function flowerLineage(series: FlowerBreedingSeries, targetId?: number) {
  const members = new Map(series.members.map((flower) => [flower.id, flower]));
  const byProduct = new Map<number, Recipe[]>();
  for (const recipe of series.recipes) {
    const id = recipe.productItemId;
    byProduct.set(id, [...(byProduct.get(id) ?? []), recipe]);
  }
  const targets = [...byProduct.keys()].flatMap((id) => members.get(id) ?? []);
  if (!targets.length) return null;
  const target = targets.find((flower) => flower.id === targetId);
  if (!target) return { targets, target, recipes: series.recipes };

  const needed = new Set<number>();
  function trace(id: number) {
    if (needed.has(id)) return;
    needed.add(id);
    for (const { parentItemIds } of byProduct.get(id) ?? []) {
      for (const parentId of parentItemIds) trace(parentId);
    }
  }
  trace(target.id);
  const recipes = series.recipes.filter(({ productItemId }) => needed.has(productItemId));
  return { targets, target, recipes };
}
