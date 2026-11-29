import type { DyeFlower, DyeGroup, DyeingTopic, DyeRecipe } from "./model";

type FlowerPick = { kind: "cell"; familyId: number | null; tag: string };
type RecipePick = { kind: "recipe"; recipe: DyeRecipe; rowTag: string };
export type MatrixPick =
  | FlowerPick
  | RecipePick
  | { kind: "target"; groupId: number | null }
  | { kind: "quality"; quality: number | null };

export interface MatrixSelection {
  targetId: number | null;
  quality: number | null;
  choice: RecipePick | null;
  flower: FlowerPick | null;
}

export const allColors: MatrixSelection = {
  targetId: null,
  quality: null,
  choice: null,
  flower: null,
};
export const shortColorName = (tag: string) => tag.replace(/色系?$|系$/u, "") || tag;

export function recipeName(recipe: DyeRecipe) {
  return recipe.kind === "single"
    ? `单花${shortColorName(recipe.tag)}`
    : `${shortColorName(recipe.first)}＋${shortColorName(recipe.second)}`;
}

export function flowerChoices(
  data: DyeingTopic,
  tag: string,
  quality: number | null,
  omitId?: number,
) {
  return flowersForQuality(data.flowersByColor.get(tag) ?? [], quality).filter(
    (flower) => flower.id !== omitId,
  );
}

export interface FlowerDyeingResult {
  group: DyeGroup;
  single: boolean;
  partners: { tag: string; flowers: DyeFlower[] }[];
}

export function flowerDyeingResults(
  data: DyeingTopic,
  tag: string,
  flower: DyeFlower,
  quality: number | null,
): FlowerDyeingResult[] {
  if (quality !== null && flower.quality !== quality) return [];
  return data.targets.flatMap((group) => {
    const recipes = data.availableRecipes.filter(
      (recipe) =>
        recipe.group?.id === group.id && usesColor(recipe, tag) && matchesQuality(recipe, quality),
    );
    if (!recipes.length) return [];
    const partners = recipes.flatMap((recipe) => {
      if (recipe.kind === "single") return [];
      const partner = recipe.first === tag ? recipe.second : recipe.first;
      return [{ tag: partner, flowers: flowerChoices(data, partner, quality, flower.id) }];
    });
    return [{ group, single: recipes.some((recipe) => recipe.kind === "single"), partners }];
  });
}

export function usesColor(recipe: DyeRecipe, tag: string) {
  return recipe.kind === "single"
    ? recipe.tag === tag
    : recipe.first === tag || recipe.second === tag;
}

export function flowerDyeingUses(data: DyeingTopic, itemId: number) {
  for (const [tag, flowers] of data.flowersByColor) {
    const flower = flowers.find(({ id }) => id === itemId);
    if (!flower) continue;
    const results = flowerDyeingResults(data, tag, flower, null);
    return results.length ? { tag, results } : null;
  }
  return null;
}

export function isPickedRecipe(choice: RecipePick | null, recipe: DyeRecipe, rowTag: string) {
  if (!choice || choice.rowTag !== rowTag) return false;
  const current = choice.recipe;
  return recipe.kind === "single"
    ? current.kind === "single" && current.tag === recipe.tag
    : current.kind === "pair" && current.first === recipe.first && current.second === recipe.second;
}

function matchesQuality(recipe: DyeRecipe, quality: number | null) {
  return quality === null || recipe.qualities.includes(quality);
}

export function canPickRecipe(recipe: DyeRecipe, { targetId, quality, flower }: MatrixSelection) {
  if (!recipe.group || !matchesQuality(recipe, quality)) return false;
  if (targetId === null && !flower) return true;
  return (
    recipe.count > 0 &&
    (targetId === null || targetId === recipe.group.id) &&
    (!flower || usesColor(recipe, flower.tag))
  );
}

export function allowedFlowerTags(
  data: DyeingTopic,
  { targetId, choice, quality }: MatrixSelection,
) {
  if (choice) {
    const { recipe } = choice;
    if (!recipe.count) return new Set<string>();
    return new Set(recipe.kind === "single" ? [recipe.tag] : [recipe.first, recipe.second]);
  }
  if (targetId === null) return null;
  const tags = new Set<string>();
  for (const recipe of data.availableRecipes) {
    if (recipe.group?.id !== targetId || !matchesQuality(recipe, quality)) continue;
    if (recipe.kind === "single") tags.add(recipe.tag);
    else {
      tags.add(recipe.first);
      tags.add(recipe.second);
    }
  }
  return tags;
}

export function pickMatrixItem(
  data: DyeingTopic,
  selection: MatrixSelection,
  pick: MatrixPick,
): MatrixSelection {
  switch (pick.kind) {
    case "target":
      return { ...allColors, targetId: pick.groupId, quality: selection.quality };
    case "quality":
      return { ...allColors, targetId: selection.targetId, quality: pick.quality };
    case "cell": {
      const allowed = allowedFlowerTags(data, selection);
      if ((allowed && !allowed.has(pick.tag)) || !flowerPreview(data, pick, selection.quality))
        return selection;
      const current = selection.flower;
      const same = current?.tag === pick.tag && current.familyId === pick.familyId;
      return { ...selection, flower: same ? null : pick };
    }
    case "recipe":
      if (!canPickRecipe(pick.recipe, selection)) return selection;
      if (isPickedRecipe(selection.choice, pick.recipe, pick.rowTag))
        return {
          ...selection,
          choice: null,
          flower: selection.targetId === null ? selection.flower : null,
        };
      return { ...selection, choice: pick };
  }
}

export function recipePreview(data: DyeingTopic, selection: MatrixSelection) {
  const recipe = selection.choice?.recipe;
  if (recipe?.group) {
    return {
      label: `${recipeName(recipe)} → ${recipe.group.name}${recipe.count ? "" : "（缺花材）"}`,
      summary: null,
      swatches: recipe.group.swatches,
    };
  }
  const target = data.targets.find((entry) => entry.id === selection.targetId);
  const count = data.availableRecipes.filter((entry) => canPickRecipe(entry, selection)).length;
  if (selection.flower) {
    const match = `${selection.flower.tag}匹配`;
    return {
      label: target ? `${target.name} · ${match}` : match,
      summary: `${count} 种配法`,
      swatches: target?.swatches ?? null,
    };
  }
  if (!target)
    return selection.quality === null
      ? null
      : { label: "当前品阶", summary: `${count} 种配法`, swatches: null };
  return {
    label: target.name,
    summary: `${count} 种配法 · ${target.swatches.length} 个色调`,
    swatches: target.swatches,
  };
}

export function flowersForQuality(flowers: DyeFlower[], quality: number | null) {
  return quality === null ? flowers : flowers.filter((flower) => flower.quality === quality);
}

export function flowerPreview(
  data: DyeingTopic,
  flower: FlowerPick | null,
  quality: number | null = null,
) {
  if (!flower) return null;
  const family = data.families.find((entry) => entry.id === flower.familyId);
  const flowers = flowersForQuality(family?.flowersByColor.get(flower.tag) ?? [], quality);
  return family && flowers?.length
    ? { label: `${family.name} · ${flower.tag}匹配`, summary: `${flowers.length} 种`, flowers }
    : null;
}
