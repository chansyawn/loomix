import type { FlowerBreedingSeries } from "@/features/plants/model";

export type Flower = FlowerBreedingSeries["members"][number];
type Recipe = FlowerBreedingSeries["recipes"][number];

export interface FlowerBranch {
  flower: Flower;
  parents: FlowerBranch[];
}

export function flowerLineage(series: FlowerBreedingSeries, targetId?: number) {
  const flowers = new Map(series.members.map((flower) => [flower.id, flower]));
  const recipes = new Map<number, Recipe[]>();
  const parents = new Set<number>();
  for (const recipe of series.recipes) {
    const { productItemId, parentItemIds } = recipe;
    recipes.set(productItemId, [...(recipes.get(productItemId) ?? []), recipe]);
    for (const parent of parentItemIds) parents.add(parent);
  }
  const targets = [...recipes.keys()].flatMap((id) => flowers.get(id) ?? []);
  const target =
    targets.find(({ id }) => id === targetId) ??
    targets.filter(({ id }) => !parents.has(id)).at(-1) ??
    targets.at(-1);
  if (!target) return null;

  const sources = new Map<number, Flower>();
  const included = new Set<Recipe>();
  const visiting = new Set<number>();
  function branch(id: number): FlowerBranch | null {
    const flower = flowers.get(id);
    if (!flower || visiting.has(id)) return null;
    const routes = recipes.get(id);
    if (!routes) {
      sources.set(id, flower);
      return { flower, parents: [] };
    }
    visiting.add(id);
    const branches: FlowerBranch[] = [];
    let complete = routes.length === 1;
    for (const route of routes) {
      included.add(route);
      for (const parent of new Set(route.parentItemIds)) {
        const node = branch(parent);
        if (node) branches.push(node);
        else complete = false;
      }
    }
    visiting.delete(id);
    return complete ? { flower, parents: branches } : null;
  }
  const tree = branch(target.id);
  return {
    targets,
    target,
    tree,
    sources: [...sources.values()],
    recipes: series.recipes.filter((recipe) => included.has(recipe)),
  };
}
