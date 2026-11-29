import type { DyeingTopic, DyeRecipe } from "./model";

type FlowerPick = { kind: "cell"; familyId: number | null; tag: string };
type RecipePick = { kind: "recipe"; recipe: DyeRecipe; rowTag: string };
export type MatrixPick = FlowerPick | RecipePick | { kind: "target"; groupId: number | null };

export interface MatrixSelection {
  targetId: number | null;
  choice: RecipePick | null;
  flower: FlowerPick | null;
}

export const allColors: MatrixSelection = { targetId: null, choice: null, flower: null };
export const shortColorName = (tag: string) => tag.replace(/色系?$|系$/u, "") || tag;

export function usesColor(recipe: DyeRecipe, tag: string) {
  return recipe.kind === "single"
    ? recipe.tag === tag
    : recipe.first === tag || recipe.second === tag;
}

export function isPickedRecipe(choice: RecipePick | null, recipe: DyeRecipe, rowTag: string) {
  if (!choice || choice.rowTag !== rowTag) return false;
  const current = choice.recipe;
  return recipe.kind === "single"
    ? current.kind === "single" && current.tag === recipe.tag
    : current.kind === "pair" && current.first === recipe.first && current.second === recipe.second;
}

export function canPickRecipe(recipe: DyeRecipe, { targetId, flower }: MatrixSelection) {
  if (!recipe.group) return false;
  if (targetId === null && !flower) return true;
  return (
    recipe.count > 0 &&
    (targetId === null || targetId === recipe.group.id) &&
    (!flower || usesColor(recipe, flower.tag))
  );
}

export function allowedFlowerTags(data: DyeingTopic, { targetId, choice }: MatrixSelection) {
  if (choice) {
    const { recipe } = choice;
    if (!recipe.count) return new Set<string>();
    return new Set(recipe.kind === "single" ? [recipe.tag] : [recipe.first, recipe.second]);
  }
  if (targetId === null) return null;
  const tags = new Set<string>();
  for (const recipe of data.availableRecipes) {
    if (recipe.group?.id !== targetId) continue;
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
      return { ...allColors, targetId: pick.groupId };
    case "cell": {
      const allowed = allowedFlowerTags(data, selection);
      if (allowed && !allowed.has(pick.tag)) return selection;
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
    const input =
      recipe.kind === "single"
        ? `单花${shortColorName(recipe.tag)}`
        : `${shortColorName(recipe.first)}＋${shortColorName(recipe.second)}`;
    return {
      label: `${input} → ${recipe.group.name}${recipe.count ? "" : "（缺花材）"}`,
      swatches: recipe.group.swatches,
    };
  }
  const target = data.targets.find((entry) => entry.id === selection.targetId);
  if (selection.flower) {
    const count = data.availableRecipes.filter((entry) => canPickRecipe(entry, selection)).length;
    const match = `${selection.flower.tag}匹配 · ${count} 种配法`;
    return {
      label: target ? `${target.name} · ${match}` : match,
      swatches: target?.swatches ?? null,
    };
  }
  if (!target) return null;
  return {
    label: `${target.name} · ${target.recipeCount} 种配法 · ${target.swatches.length} 个色调`,
    swatches: target.swatches,
  };
}

export function flowerPreview(data: DyeingTopic, flower: FlowerPick | null) {
  if (!flower) return null;
  const family = data.families.find((entry) => entry.id === flower.familyId);
  const names = family?.flowersByColor.get(flower.tag);
  return family && names?.length
    ? { label: `${family.name} · ${flower.tag}匹配 · ${names.length} 种`, flowers: names }
    : null;
}
