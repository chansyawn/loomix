import type { Catalog } from "@loomix/schema/catalog";
import { createFlowerDyeingIndex, type HairDyeing } from "@loomix/schema/hair-dyeing";
import { hexColor } from "@/features/clothing/hair-dyeing";

export interface DyeGroup {
  id: number;
  name: string;
  color: string;
  swatches: { id: number; color: string }[];
}

export interface ColorPair {
  kind: "pair";
  first: string;
  second: string;
  group: DyeGroup | null;
  count: number;
}

export interface SingleColor {
  kind: "single";
  tag: string;
  group: DyeGroup | null;
  count: number;
}

export type DyeRecipe = SingleColor | ColorPair;

interface FlowerFamily {
  id: number | null;
  name: string;
  flowersByColor: Map<string, string[]>;
}

const colorOrder = ["白色", "黄色", "橙色", "粉色", "红色", "紫色", "蓝色", "青色", "绿色", "黑色"];

export function buildDyeingTopic(
  data: HairDyeing,
  catalog: Pick<Catalog, "collections" | "items">,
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
        name: group.name || `色系 #${group.id}`,
        color: hexColor(group.displayColor),
        swatches: group.colorBlockIds.flatMap((id) => swatches.get(id) ?? []),
      },
    ]),
  );
  const flowerIds = new Set(data.flowerInputs.map(({ itemId }) => itemId));
  const flowerNames = new Map(
    catalog.items.filter((item) => flowerIds.has(item.id)).map((item) => [item.id, item.name]),
  );
  function flowersByColor(ids: Iterable<number>) {
    const matches = new Map<string, string[]>();
    for (const id of ids) {
      const tag = index.colorForFlower(id);
      if (tag === null) continue;
      const name = flowerNames.get(id) ?? `花材 #${id}`;
      const flowers = matches.get(tag);
      if (flowers) flowers.push(name);
      else matches.set(tag, [name]);
    }
    return matches;
  }
  const counts = new Map(
    [...flowersByColor(flowerIds)].map(([tag, flowers]) => [tag, flowers.length]),
  );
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
  const singleByColor = new Map<string, SingleColor>(
    colors.map((tag) => {
      const group = groupsById.get(index.ruleForColors(tag)?.groupId ?? -1) ?? null;
      return [tag, { kind: "single", tag, group, count: group ? (counts.get(tag) ?? 0) : 0 }];
    }),
  );
  const matrix: ColorPair[][] = colors.map(() => []);
  for (const [row, first] of colors.entries()) {
    for (let column = row; column < colors.length; column++) {
      const second = colors[column];
      const rule = index.ruleForColors(first, second);
      const total = counts.get(first) ?? 0;
      const combinations =
        first === second ? (total * (total - 1)) / 2 : total * (counts.get(second) ?? 0);
      const pair: ColorPair = {
        kind: "pair",
        first,
        second,
        group: rule ? (groupsById.get(rule.groupId) ?? null) : null,
        count: rule ? combinations : 0,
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
  return { colors, families, counts, singleByColor, matrix, targets, availableRecipes };
}

export type DyeingTopic = ReturnType<typeof buildDyeingTopic>;
