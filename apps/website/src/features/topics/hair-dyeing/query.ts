import type { ColorPair, DyeingTopic, DyeRecipe, Flower } from "./model";

export type FlowerSelection =
  | { kind: "flower"; flower: Flower }
  | { kind: "cell"; family: string; tag: string; flowers: Flower[] };

export function flowersInCell(flowers: Flower[], tag: string) {
  return flowers.filter((flower) => flower.match === tag);
}

export function queryDyeing(
  data: DyeingTopic,
  target: number | null,
  selection: FlowerSelection | null,
) {
  const flowers = !selection
    ? data.flowers
    : selection.kind === "flower"
      ? [selection.flower]
      : selection.flowers;
  const tags = new Set(flowers.map((flower) => flower.match));
  const singles = flowers.filter(
    (flower) => flower.singleGroup !== null && (target === null || flower.singleGroup === target),
  );
  const pairs = data.pairs.filter(
    (pair) =>
      pair.count > 0 &&
      (target === null || pair.group?.id === target) &&
      (!selection || tags.has(pair.first) || tags.has(pair.second)),
  );
  return { flowers, singles, pairs };
}

export function pairIngredients(data: DyeingTopic, pair: ColorPair, preferred: Flower[]) {
  const choose = (tag: string, used?: number) =>
    preferred.find((flower) => flower.match === tag && flower.id !== used) ??
    data.byColor.get(tag)?.find((flower) => flower.id !== used) ??
    null;
  const first = choose(pair.first);
  return [first, choose(pair.second, first?.id)] as const;
}

export function recipeTags(recipe: DyeRecipe) {
  return recipe.kind === "single" ? [recipe.tag] : [recipe.first, recipe.second];
}

export function recipeIngredients(data: DyeingTopic, recipe: DyeRecipe, preferred: Flower[]) {
  if (recipe.kind === "pair") return pairIngredients(data, recipe, preferred);
  return [
    preferred.find((flower) => flower.match === recipe.tag) ??
      data.byColor.get(recipe.tag)?.[0] ??
      null,
  ];
}
