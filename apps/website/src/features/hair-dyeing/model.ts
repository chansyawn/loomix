import type { GameplayTagIndex } from "@loomix/schema/gameplay-tags";
import { m } from "@/paraglide/messages.js";
import type { createImageResolver } from "@loomix/schema/assets";
import type { Catalog } from "@loomix/schema/catalog";
import { createFlowerDyeingIndex, type HairDyeing } from "@loomix/schema/hair-dyeing";
import { hexColor } from "@/features/clothing/hair-dyeing";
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
  rarities: number[];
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
  rarity: number | null;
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

function combinationCount(counts: ReadonlyMap<string, number>, first: string, second?: string) {
  const total = counts.get(first) ?? 0;
  if (second === undefined) return total;
  return first === second ? (total * (total - 1)) / 2 : total * (counts.get(second) ?? 0);
}

export function recipeCombinationCount(
  data: HairDyeingData,
  recipe: DyeRecipe,
  rarity: number | null,
) {
  if (rarity === null || !recipe.count) return recipe.count;
  const counts = data.countsByRarity.get(rarity);
  if (!counts) return 0;
  return recipe.kind === "single"
    ? combinationCount(counts, recipe.tag)
    : combinationCount(counts, recipe.first, recipe.second);
}

export function buildFlowerDyeing(
  data: HairDyeing,
  items: ReadonlyMap<number, DyeFlower>,
  tags: GameplayTagIndex,
) {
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
        name: group.name || m.color_group(),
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
  const colorLabels = new Map(
    colors.map((key) => {
      const label = tags.findByName(key)?.displayName;
      if (!label) throw new Error(`染发匹配色缺少标签译名：${key}`);
      return [key, label];
    }),
  );
  const groupsByColors = new Map<string, DyeGroup>();
  for (const first of colors) {
    for (const second of [undefined, ...colors]) {
      const rule = index.ruleForColors(first, second);
      const group = rule && groupsById.get(rule.groupId);
      if (group) groupsByColors.set(flowerColorKey(first, second), group);
    }
  }
  return { colors, colorLabels, flowersById, flowersByColor, groupsByColors };
}

export type FlowerDyeing = ReturnType<typeof buildFlowerDyeing>;

function flowerColorKey(first: string, second?: string) {
  return JSON.stringify([first, second ?? null]);
}

export function groupForColors(data: FlowerDyeing, first: string, second?: string) {
  return data.groupsByColors.get(flowerColorKey(first, second)) ?? null;
}

export function buildHairDyeingData(
  data: HairDyeing,
  catalog: Pick<Catalog, "collections" | "items">,
  resolveImage: ReturnType<typeof createImageResolver>,
  tags: GameplayTagIndex,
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
          rarity: item.rarity,
          browsable: hasCatalogItemDetail(item),
        },
      ]),
  );
  const catalogData = buildFlowerDyeing(data, items, tags);
  const { colors, flowersById, flowersByColor } = catalogData;
  const counts = new Map([...flowersByColor].map(([tag, flowers]) => [tag, flowers.length]));
  const countsByRarity = new Map<number, Map<string, number>>();
  for (const [tag, flowers] of flowersByColor) {
    for (const { rarity } of flowers) {
      if (rarity === null) continue;
      const totals = countsByRarity.get(rarity) ?? new Map<string, number>();
      totals.set(tag, (totals.get(tag) ?? 0) + 1);
      countsByRarity.set(rarity, totals);
    }
  }
  const rarities = [...countsByRarity.keys()].sort((first, second) => first - second);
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
    families.push({ id: null, name: m.no_series(), flowersByColor: groupFlowers(ungrouped) });

  function recipeResult(first: string, second?: string): RecipeResult {
    const group = groupForColors(catalogData, first, second);
    if (!group) return { group, count: 0, rarities: [] };
    return {
      group,
      count: combinationCount(counts, first, second),
      rarities: [...countsByRarity].flatMap(([rarity, totals]) =>
        combinationCount(totals, first, second) > 0 ? [rarity] : [],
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
  const targets = [...new Set(availableRecipes.flatMap((recipe) => recipe.group ?? []))];
  return {
    ...catalogData,
    families,
    counts,
    countsByRarity,
    rarities,
    singleByColor,
    matrix,
    targets,
    availableRecipes,
  };
}

export type HairDyeingData = ReturnType<typeof buildHairDyeingData>;
