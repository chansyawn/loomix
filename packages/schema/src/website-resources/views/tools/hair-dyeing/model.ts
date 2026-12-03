import type { createImageResolver } from "@loomix/schema/assets";
import type { Catalog } from "@loomix/schema/catalog";
import { createFlowerDyeingIndex, type HairDyeing } from "@loomix/schema/hair-dyeing";
import { hexColor } from "../../omnidex/dress-up/hair-dyeing.ts";
import { hasCatalogItemDetail, isListedItem } from "@loomix/schema/catalog";

export interface DyeGroup {
  id: number;
  name: string;
  color: string;
  swatches: { id: number; color: string }[];
}

interface RecipeResult {
  group: DyeGroup | null;
  count: number;
  qualities: number[];
}

export interface ColorPair extends RecipeResult {
  kind: "pair";
  first: string;
  second: string;
}

export interface SingleColor extends RecipeResult {
  kind: "single";
  tag: string;
}

export type DyeRecipe = SingleColor | ColorPair;

export interface DyeFlower {
  id: number;
  name: string;
  image: string | null;
  quality: number | null;
  browsable?: boolean;
}

export type MatchedFlower = DyeFlower & { tag: string };

interface FlowerFamily {
  id: number | null;
  name: string;
  flowersByColor: Map<string, DyeFlower[]>;
}

const colorOrder = ["白色", "黄色", "橙色", "粉色", "红色", "紫色", "蓝色", "青色", "绿色", "黑色"];

function groupFlowers(flowers: Iterable<MatchedFlower>) {
  const groups = new Map<string, MatchedFlower[]>();
  for (const flower of flowers) {
    const matches = groups.get(flower.tag);
    if (matches) matches.push(flower);
    else groups.set(flower.tag, [flower]);
  }
  return groups;
}

function combinationCount(counts: Map<string, number>, first: string, second?: string) {
  const total = counts.get(first) ?? 0;
  if (second === undefined) return total;
  return first === second ? (total * (total - 1)) / 2 : total * (counts.get(second) ?? 0);
}

export function buildFlowerDyeing(data: HairDyeing, items: ReadonlyMap<number, DyeFlower>) {
  const index = createFlowerDyeingIndex(data);
  const swatches = new Map(
    data.colorBlocks.map((block) => [
      block.id,
      { id: block.id, color: hexColor(block.displayColor) },
    ]),
  );
  const groupsById = new Map(
    data.colorGroups.map((group) => [
      group.id,
      {
        id: group.id,
        name: group.name || `色系 #${group.id}`,
        color: hexColor(group.displayColor),
        swatches: group.colorBlockIds.flatMap((id) => swatches.get(id) ?? []),
      },
    ]),
  );
  const flowersById = new Map<number, MatchedFlower>();
  for (const { itemId } of data.flowerInputs) {
    const tag = index.colorForFlower(itemId);
    const flower = items.get(itemId);
    if (tag === null || !flower) continue;
    flowersById.set(itemId, { ...flower, tag });
  }
  const flowersByColor = groupFlowers(flowersById.values());
  const colors = [
    ...new Set([...colorOrder.filter((tag) => flowersByColor.has(tag)), ...flowersByColor.keys()]),
  ];
  function groupForColors(first: string, second?: string) {
    const rule = index.ruleForColors(first, second);
    return rule ? (groupsById.get(rule.groupId) ?? null) : null;
  }
  return { colors, flowersById, flowersByColor, groupForColors };
}

export type FlowerDyeing = ReturnType<typeof buildFlowerDyeing>;

export function projectDyeingTool(
  data: HairDyeing,
  catalog: Pick<Catalog, "collections" | "items">,
  resolveImage: ReturnType<typeof createImageResolver>,
) {
  const flowerIds = new Set(data.flowerInputs.map(({ itemId }) => itemId));
  const items = new Map(
    catalog.items
      .filter(isListedItem)
      .filter((item) => flowerIds.has(item.id))
      .map((item) => [
        item.id,
        {
          id: item.id,
          name: item.name,
          image: resolveImage(item.image),
          quality: item.quality,
          browsable: hasCatalogItemDetail(item),
        },
      ]),
  );
  const catalogData = buildFlowerDyeing(data, items);
  const { colors, flowersById, flowersByColor, groupForColors } = catalogData;
  const counts = new Map([...flowersByColor].map(([tag, flowers]) => [tag, flowers.length]));
  const countsByQuality = new Map<number, Map<string, number>>();
  for (const [tag, flowers] of flowersByColor) {
    for (const { quality } of flowers) {
      if (quality === null) continue;
      const totals = countsByQuality.get(quality) ?? new Map<string, number>();
      totals.set(tag, (totals.get(tag) ?? 0) + 1);
      countsByQuality.set(quality, totals);
    }
  }
  const qualities = [...countsByQuality.keys()].sort((first, second) => first - second);
  const ungrouped = new Set(flowersById.values());
  const families: FlowerFamily[] = [];
  for (const group of catalog.collections) {
    if (group.memberKind !== "plant") continue;
    const members = [...new Set(group.memberIds)].flatMap((id) => flowersById.get(id) ?? []);
    if (!members.length) continue;
    families.push({ id: group.id, name: group.name, flowersByColor: groupFlowers(members) });
    for (const flower of members) ungrouped.delete(flower);
  }
  if (ungrouped.size)
    families.push({ id: null, name: "未分系列", flowersByColor: groupFlowers(ungrouped) });

  function recipeResult(first: string, second?: string): RecipeResult {
    const group = groupForColors(first, second);
    if (!group) return { group, count: 0, qualities: [] };
    return {
      group,
      count: combinationCount(counts, first, second),
      qualities: [...countsByQuality].flatMap(([quality, totals]) =>
        combinationCount(totals, first, second) > 0 ? [quality] : [],
      ),
    };
  }
  const singleByColor = new Map<string, SingleColor>(
    colors.map((tag) => [tag, { kind: "single", tag, ...recipeResult(tag) }]),
  );
  const matrix = colors.map((second, row) =>
    colors.slice(0, row + 1).map((first): ColorPair => ({
      kind: "pair",
      first,
      second,
      ...recipeResult(first, second),
    })),
  );
  const availableRecipes = [...singleByColor.values(), ...matrix.flat()].filter(
    (recipe) => recipe.count > 0,
  );
  return {
    colors,
    flowers: [...flowersById.values()],
    families: families.map(({ flowersByColor, ...family }) => ({
      ...family,
      flowersByColor: [...flowersByColor].map(([tag, flowers]): [string, number[]] => [
        tag,
        flowers.map(({ id }) => id),
      ]),
    })),
    counts: [...counts],
    countsByQuality: [...countsByQuality].map(
      ([quality, totals]) => [quality, [...totals]] as const,
    ),
    qualities,
    single: [...singleByColor.values()],
    matrix,
    targets: [...new Set(availableRecipes.flatMap((recipe) => recipe.group ?? []))],
  };
}

export type DyeingToolDocument = ReturnType<typeof projectDyeingTool>;

export function openDyeingTool(document: DyeingToolDocument) {
  const flowersById = new Map(document.flowers.map((flower) => [flower.id, flower]));
  const singles = new Map(document.single.map((recipe) => [recipe.tag, recipe]));
  const pairs = new Map(document.matrix.flat().map((recipe) => [dyeRecipeKey(recipe), recipe]));
  return {
    colors: document.colors,
    flowersById,
    flowersByColor: groupFlowers(document.flowers),
    families: document.families.map(({ flowersByColor, ...family }): FlowerFamily => ({
      ...family,
      flowersByColor: new Map(
        flowersByColor.map(([tag, ids]) => [
          tag,
          ids.map((id) => {
            const flower = flowersById.get(id);
            if (!flower) throw new Error(`Missing dyeing flower ${id}`);
            return flower;
          }),
        ]),
      ),
    })),
    counts: new Map(document.counts),
    countsByQuality: new Map(
      document.countsByQuality.map(([quality, totals]) => [quality, new Map(totals)]),
    ),
    qualities: document.qualities,
    singleByColor: singles,
    matrix: document.matrix,
    targets: document.targets,
    availableRecipes: [...document.single, ...document.matrix.flat()].filter(
      ({ count }) => count > 0,
    ),
    groupForColors(first: string, second?: string) {
      return second === undefined
        ? (singles.get(first)?.group ?? null)
        : (pairs.get(pairKey(first, second))?.group ?? null);
    },
  };
}

function pairKey(first: string, second: string) {
  return JSON.stringify([first, second].sort());
}

export function dyeRecipeKey(recipe: DyeRecipe) {
  return recipe.kind === "single"
    ? JSON.stringify([recipe.tag])
    : pairKey(recipe.first, recipe.second);
}

export type DyeingTool = ReturnType<typeof openDyeingTool>;
