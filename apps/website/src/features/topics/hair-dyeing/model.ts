import type { Catalog } from "@loomix/schema/catalog";
import { createImageResolver, type ImageIndex } from "@loomix/schema/assets";
import { createFlowerDyeingIndex, type HairDyeing } from "@loomix/schema/hair-dyeing";
import { hexColor } from "@/features/clothing/hair-dyeing";

export interface Flower {
  id: number;
  name: string;
  image: string | null;
  petals: string[];
  match: string | null;
  singleGroup: number | null;
}

export interface DyeGroup {
  id: number;
  name: string;
  color: string;
  swatches: string[];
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

const colorOrder = ["白色", "黄色", "橙色", "粉色", "红色", "紫色", "蓝色", "青色", "绿色", "黑色"];

export function buildDyeingTopic(data: HairDyeing, catalog: Catalog, images: ImageIndex) {
  const index = createFlowerDyeingIndex(data);
  const image = createImageResolver(images);
  const items = new Map(catalog.items.map((item) => [item.id, item]));
  const blocks = new Map(data.colorBlocks.map((block) => [block.id, hexColor(block.displayColor)]));
  const groupsById = new Map(
    data.colorGroups.map((group) => [
      group.id,
      {
        id: group.id,
        name: group.name || `色系 #${group.id}`,
        color: hexColor(group.displayColor),
        swatches: group.colorBlockIds.flatMap((id) => blocks.get(id) ?? []),
      },
    ]),
  );
  const flowers: Flower[] = data.flowerInputs.map(({ itemId, colorTags }) => {
    const item = items.get(itemId);
    return {
      id: itemId,
      name: item?.name ?? `花材 #${itemId}`,
      image: image(item?.image ?? null),
      petals: item?.kind === "plant" ? (item.flowerColors ?? colorTags) : colorTags,
      match: index.colorForFlower(itemId),
      singleGroup: index.match(itemId)?.groupId ?? null,
    };
  });
  const flowersById = new Map(flowers.map((flower) => [flower.id, flower]));
  const families: { id: number | null; name: string; flowers: Flower[] }[] = catalog.collections
    .filter((group) => group.memberKind === "plant")
    .map((group) => ({
      id: group.id,
      name: group.name,
      flowers: [...new Set(group.memberIds)].flatMap((id) => flowersById.get(id) ?? []),
    }))
    .filter((family) => family.flowers.length);
  const grouped = new Set(families.flatMap((family) => family.flowers.map((flower) => flower.id)));
  const ungrouped = flowers.filter((flower) => !grouped.has(flower.id));
  if (ungrouped.length) families.push({ id: null, name: "未分系列", flowers: ungrouped });

  const tags = new Set(flowers.flatMap((flower) => flower.match ?? []));
  for (const rule of data.flowerRules) {
    if (rule.singleTag && index.ruleForColors(rule.singleTag)) tags.add(rule.singleTag);
    if (rule.pairTags && index.ruleForColors(...rule.pairTags)) {
      for (const tag of rule.pairTags) tags.add(tag);
    }
  }
  const colors = [...new Set([...colorOrder.filter((tag) => tags.has(tag)), ...tags])];
  const byColor = new Map(
    colors.map((tag) => [tag, flowers.filter((flower) => flower.match === tag)]),
  );
  const singleByColor = new Map<string, SingleColor>(
    colors.map((tag) => {
      const group = groupsById.get(index.ruleForColors(tag)?.groupId ?? -1) ?? null;
      return [tag, { kind: "single", tag, group, count: group ? byColor.get(tag)!.length : 0 }];
    }),
  );
  const paint = new Map(colors.map((tag) => [tag, singleByColor.get(tag)?.group?.color]));
  const pairs: ColorPair[] = [];
  const matrix: ColorPair[][] = colors.map(() => []);
  for (const [row, first] of colors.entries()) {
    for (let column = row; column < colors.length; column++) {
      const second = colors[column];
      const rule = index.ruleForColors(first, second);
      const total = byColor.get(first)!.length;
      const combinations =
        first === second ? (total * (total - 1)) / 2 : total * byColor.get(second)!.length;
      const pair: ColorPair = {
        kind: "pair",
        first,
        second,
        group: rule ? (groupsById.get(rule.groupId) ?? null) : null,
        count: rule ? combinations : 0,
      };
      matrix[row][column] = matrix[column][row] = pair;
      if (pair.group) pairs.push(pair);
    }
  }
  const outputs = new Set([
    ...pairs.map((pair) => pair.group?.id),
    ...Array.from(singleByColor.values(), (single) => single.group?.id),
  ]);
  const groups = data.colorGroups
    .filter((group) => outputs.has(group.id))
    .sort((left, right) => left.unlock.sort - right.unlock.sort || left.id - right.id)
    .map((group) => groupsById.get(group.id)!);
  return { colors, flowers, families, byColor, singleByColor, paint, groups, pairs, matrix };
}

export type DyeingTopic = ReturnType<typeof buildDyeingTopic>;
