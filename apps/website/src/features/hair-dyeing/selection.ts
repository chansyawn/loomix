import { createNameMatcher } from "@/features/name-search/matcher";
import { groupForColors, type DyeRecipe, type HairDyeingData, type MatchedFlower } from "./model";

export type FlowerSlot = "first" | "second";

export interface DyePreferences {
  preferred: Map<string, number>;
  recipes: Map<number, DyeRecipe>;
}

export interface DyeSelection extends DyePreferences {
  recipe: DyeRecipe;
  first: MatchedFlower;
  second?: MatchedFlower;
}

export function recipeTags(recipe: DyeRecipe, leadingTag?: string): [string] | [string, string] {
  if (recipe.kind === "single") return [recipe.tag];
  return recipe.second === leadingTag
    ? [recipe.second, recipe.first]
    : [recipe.first, recipe.second];
}

export function recipeKey(recipe: DyeRecipe) {
  return JSON.stringify(recipeTags(recipe));
}

export function recipeForFlowers(
  data: HairDyeingData,
  first: MatchedFlower,
  second?: MatchedFlower,
) {
  if (first.id === second?.id) return undefined;
  return data.availableRecipes.find((recipe) =>
    recipe.kind === "single"
      ? !second && recipe.tag === first.tag
      : (recipe.first === first.tag && recipe.second === second?.tag) ||
        (recipe.second === first.tag && recipe.first === second?.tag),
  );
}

export function flowerChoices(
  data: HairDyeingData,
  keyword: string,
  other?: MatchedFlower,
  targetId?: number,
) {
  const matches = createNameMatcher(keyword);
  const choices: { flower: MatchedFlower; disabled: boolean }[] = [];
  for (const tag of data.colors) {
    const group = groupForColors(data, tag, other?.tag);
    if (targetId !== undefined && group?.id !== targetId) continue;
    const colorMatches = matches(data.colorLabels.get(tag)!);
    for (const flower of data.flowersByColor.get(tag)!) {
      if (!colorMatches && !matches(flower.name)) continue;
      const disabled = !group || flower.id === other?.id;
      if (!disabled || targetId === undefined) choices.push({ flower, disabled });
    }
  }
  return choices.sort((left, right) => Number(left.disabled) - Number(right.disabled));
}

function remember(
  previous: DyePreferences | undefined,
  recipe: DyeRecipe,
  first: MatchedFlower,
  second?: MatchedFlower,
): DyeSelection {
  const preferred = new Map(previous?.preferred);
  if (second) preferred.set(second.tag, second.id);
  preferred.set(first.tag, first.id);
  const recipes = new Map(previous?.recipes);
  recipes.set(recipe.group.id, recipe);
  return { recipe, first, second, preferred, recipes };
}

export function defaultDyeSelection(data: HairDyeingData) {
  const initial =
    data.availableRecipes.find((recipe) => recipe.kind === "pair") ?? data.availableRecipes[0];
  return initial && chooseRecipe(data, initial);
}

export function restoreDyeSelection(
  data: HairDyeingData,
  ids: number[],
  initial: DyeSelection,
  preferences?: DyePreferences,
) {
  const [first, second] = ids.flatMap((id) => data.flowersById.get(id) ?? []);
  if (first) {
    const recipe = recipeForFlowers(data, first, second);
    if (recipe) return remember(preferences, recipe, first, second);
    const single = recipeForFlowers(data, first);
    if (single) return remember(preferences, single, first);
  }
  return preferences
    ? remember(preferences, initial.recipe, initial.first, initial.second)
    : initial;
}

export function chooseRecipe(
  data: HairDyeingData,
  recipe: DyeRecipe,
  previous?: DyeSelection,
): DyeSelection {
  const [firstTag, secondTag] = recipeTags(recipe, previous?.first.tag);
  function preferredFlower(tag: string, except?: MatchedFlower) {
    const options = data.flowersByColor.get(tag)!;
    const preferred = previous?.preferred.get(tag);
    return (
      options.find(({ id }) => id === preferred && id !== except?.id) ??
      options.find(({ id }) => id !== except?.id)!
    );
  }
  const first = preferredFlower(firstTag);
  const second = secondTag ? preferredFlower(secondTag, first) : undefined;
  return remember(previous, recipe, first, second);
}

export function chooseFlower(
  data: HairDyeingData,
  previous: DyeSelection,
  slot: FlowerSlot,
  flower: MatchedFlower | undefined,
): DyeSelection {
  const first = slot === "first" ? flower : previous.first;
  const second = slot === "second" ? flower : previous.second;
  if (!first) return previous;
  const recipe = recipeForFlowers(data, first, second);
  return recipe ? remember(previous, recipe, first, second) : previous;
}
