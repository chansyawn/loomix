import { createImageResolver, type ImageIndex } from "@loomix/schema/assets";
import type { Catalog } from "@loomix/schema/catalog";
import { createFlowerDyeingIndex, type HairDyeing } from "@loomix/schema/hair-dyeing";
import { hexColor } from "@/features/clothing/hair-dyeing";
import { hasCatalogItemDetail } from "@/features/omnidex-view";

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
  browsable: boolean;
}

interface FlowerFamily {
  id: number | null;
  name: string;
  flowersByColor: Map<string, DyeFlower[]>;
}

const colorOrder = ["白色", "黄色", "橙色", "粉色", "红色", "紫色", "蓝色", "青色", "绿色", "黑色"];

function combinationCount(counts: Map<string, number>, first: string, second?: string) {
  const total = counts.get(first) ?? 0;
  if (second === undefined) return total;
  return first === second ? (total * (total - 1)) / 2 : total * (counts.get(second) ?? 0);
}

export function buildDyeingTopic(
  data: HairDyeing,
  catalog: Pick<Catalog, "collections" | "items">,
  imageIndex: ImageIndex,
) {
  const index = createFlowerDyeingIndex(data);
  const resolveImage = createImageResolver(imageIndex);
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
  const flowerIds = new Set(data.flowerInputs.map(({ itemId }) => itemId));
  const flowerItems = new Map(
    catalog.items
      .filter((item) => flowerIds.has(item.id))
      .map((item) => [
        item.id,
        {
          id: item.id,
          name: item.name,
          image: resolveImage(item.image),
          quality: "quality" in item ? item.quality : null,
          browsable: hasCatalogItemDetail(item),
        },
      ]),
  );
  function flowersByColor(ids: Iterable<number>) {
    const matches = new Map<string, DyeFlower[]>();
    for (const id of ids) {
      const tag = index.colorForFlower(id);
      if (tag === null) continue;
      const flower = flowerItems.get(id) ?? {
        id,
        name: `花材 #${id}`,
        image: null,
        quality: null,
        browsable: false,
      };
      const flowers = matches.get(tag);
      if (flowers) flowers.push(flower);
      else matches.set(tag, [flower]);
    }
    return matches;
  }
  const allFlowers = flowersByColor(flowerIds);
  const counts = new Map([...allFlowers].map(([tag, flowers]) => [tag, flowers.length]));
  const countsByQuality = new Map<number, Map<string, number>>();
  for (const [tag, flowers] of allFlowers) {
    for (const { quality } of flowers) {
      if (quality === null) continue;
      const totals = countsByQuality.get(quality) ?? new Map<string, number>();
      totals.set(tag, (totals.get(tag) ?? 0) + 1);
      countsByQuality.set(quality, totals);
    }
  }
  const qualities = [...countsByQuality.keys()].sort((first, second) => first - second);
  const ungrouped = new Set(flowerIds);
  const families: FlowerFamily[] = [];
  for (const group of catalog.collections) {
    if (group.memberKind !== "plant") continue;
    const members = new Set(group.memberIds?.filter((id) => flowerIds.has(id)));
    if (!members.size) continue;
    families.push({ id: group.id, name: group.name, flowersByColor: flowersByColor(members) });
    for (const id of members) ungrouped.delete(id);
  }
  if (ungrouped.size)
    families.push({ id: null, name: "未分系列", flowersByColor: flowersByColor(ungrouped) });

  const colors = [...new Set([...colorOrder.filter((tag) => counts.has(tag)), ...counts.keys()])];
  function recipeResult(first: string, second?: string): RecipeResult {
    const rule = index.ruleForColors(first, second);
    const group = rule ? (groupsById.get(rule.groupId) ?? null) : null;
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
  const matrix: ColorPair[][] = colors.map(() => []);
  for (const [row, first] of colors.entries()) {
    for (let column = row; column < colors.length; column++) {
      const second = colors[column];
      const pair: ColorPair = {
        kind: "pair",
        first,
        second,
        ...recipeResult(first, second),
      };
      matrix[row][column] = matrix[column][row] = pair;
    }
  }
  const recipeCounts = new Map<DyeGroup, number>();
  const pairs = matrix.flatMap((row, index) => row.slice(index));
  const availableRecipes = [...singleByColor.values(), ...pairs].filter(
    (recipe) => recipe.count > 0,
  );
  for (const recipe of availableRecipes) {
    if (recipe.group) recipeCounts.set(recipe.group, (recipeCounts.get(recipe.group) ?? 0) + 1);
  }
  const targets = [...recipeCounts].map(([group, recipeCount]) => ({ ...group, recipeCount }));
  return {
    colors,
    flowersByColor: allFlowers,
    families,
    counts,
    countsByQuality,
    qualities,
    singleByColor,
    matrix,
    targets,
    availableRecipes,
  };
}

export type DyeingTopic = ReturnType<typeof buildDyeingTopic>;
