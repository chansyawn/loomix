import type {
  DyeFlower,
  DyeGroup,
  DyeingTool,
  DyeRecipe,
  FlowerDyeing,
  MatchedFlower,
} from "./model.ts";
import { dyeRecipeKey } from "./model.ts";

type FlowerPick = { kind: "cell"; familyId: number | null; tag: string };
export type MatrixPick =
  | FlowerPick
  | { kind: "recipe"; recipe: DyeRecipe }
  | { kind: "target"; groupId: number | null }
  | { kind: "quality"; quality: number | null };

export interface MatrixSelection {
  targetId: number | null;
  quality: number | null;
  choice: DyeRecipe | null;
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

export interface FlowerDyeingResult {
  group: DyeGroup;
  single: boolean;
  partners: { tag: string; flowers: DyeFlower[] }[];
}

export function flowerDyeingResults(
  data: FlowerDyeing,
  flower: MatchedFlower,
  quality: number | null,
): FlowerDyeingResult[] {
  if (quality !== null && flower.quality !== quality) return [];
  const results = new Map<number, FlowerDyeingResult>();
  const single = data.groupForColors(flower.tag);
  if (single) results.set(single.id, { group: single, single: true, partners: [] });
  for (const tag of data.colors) {
    const group = data.groupForColors(flower.tag, tag);
    if (!group) continue;
    const flowers = data.flowersByColor
      .get(tag)!
      .filter(
        (partner) => partner.id !== flower.id && (quality === null || partner.quality === quality),
      );
    if (!flowers.length) continue;
    const result = results.get(group.id) ?? { group, single: false, partners: [] };
    result.partners.push({ tag, flowers });
    results.set(group.id, result);
  }
  return [...results.values()];
}

export function usesColor(recipe: DyeRecipe, tag: string) {
  return recipe.kind === "single"
    ? recipe.tag === tag
    : recipe.first === tag || recipe.second === tag;
}

export function flowerDyeingUses(data: FlowerDyeing, itemId: number) {
  const flower = data.flowersById.get(itemId);
  if (!flower) return null;
  const results = flowerDyeingResults(data, flower, null);
  return results.length ? { tag: flower.tag, results } : null;
}

export function matchesQuality(recipe: DyeRecipe, quality: number | null) {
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
  data: DyeingTool,
  { targetId, choice, quality }: MatrixSelection,
) {
  if (choice) {
    if (!choice.count) return new Set<string>();
    return new Set(choice.kind === "single" ? [choice.tag] : [choice.first, choice.second]);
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
  data: DyeingTool,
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
      if (selection.choice && dyeRecipeKey(selection.choice) === dyeRecipeKey(pick.recipe))
        return {
          ...selection,
          choice: null,
          flower: selection.targetId === null ? selection.flower : null,
        };
      return { ...selection, choice: pick.recipe };
  }
}

export function recipePreview(data: DyeingTool, selection: MatrixSelection) {
  const recipe = selection.choice;
  if (recipe?.group) {
    return {
      label: `${recipeName(recipe)} → ${recipe.group.name}${recipe.count ? "" : "（缺花材）"}`,
      summary: null,
      swatches: recipe.group.swatches,
    };
  }
  if (selection.targetId === null && selection.quality === null && !selection.flower) return null;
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
  if (!target) return { label: "当前品阶", summary: `${count} 种配法`, swatches: null };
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
  data: DyeingTool,
  flower: FlowerPick | null,
  quality: number | null = null,
) {
  if (!flower) return null;
  const family = data.families.find((entry) => entry.id === flower.familyId);
  const flowers = flowersForQuality(family?.flowersByColor.get(flower.tag) ?? [], quality);
  return family && flowers.length
    ? { label: `${family.name} · ${flower.tag}匹配`, summary: `${flowers.length} 种`, flowers }
    : null;
}
