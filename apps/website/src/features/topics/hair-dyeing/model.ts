import type { Catalog } from "@loomix/schema/catalog";
import { createFlowerDyeingIndex, type HairDyeing } from "@loomix/schema/hair-dyeing";
import { hexColor } from "@/features/clothing/hair-dyeing";

export interface DyeGroup {
  id: number;
  name: string;
  color: string;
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

export function buildDyeingTopic(data: HairDyeing, catalog: Pick<Catalog, "collections">) {
  const index = createFlowerDyeingIndex(data);
  const groupsById = new Map(
    data.colorGroups.map((group) => [
      group.id,
      {
        id: group.id,
        name: group.name || `色系 #${group.id}`,
        color: hexColor(group.displayColor),
      },
    ]),
  );
  const flowerIds = new Set(data.flowerInputs.map(({ itemId }) => itemId));
  function countColors(ids: Iterable<number>) {
    const counts = new Map<string, number>();
    for (const id of ids) {
      const tag = index.colorForFlower(id);
      if (tag !== null) counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
    return counts;
  }
  const counts = countColors(flowerIds);
  const ungrouped = new Set(flowerIds);
  const families: { id: number | null; name: string; counts: Map<string, number> }[] = [];
  for (const group of catalog.collections) {
    if (group.memberKind !== "plant") continue;
    const members = new Set(group.memberIds?.filter((id) => flowerIds.has(id)));
    if (!members.size) continue;
    families.push({ id: group.id, name: group.name, counts: countColors(members) });
    for (const id of members) ungrouped.delete(id);
  }
  if (ungrouped.size) families.push({ id: null, name: "未分系列", counts: countColors(ungrouped) });

  const tags = new Set(counts.keys());
  for (const rule of data.flowerRules) {
    if (rule.singleTag && index.ruleForColors(rule.singleTag)) tags.add(rule.singleTag);
    if (rule.pairTags && index.ruleForColors(...rule.pairTags)) {
      for (const tag of rule.pairTags) tags.add(tag);
    }
  }
  const colors = [...new Set([...colorOrder.filter((tag) => tags.has(tag)), ...tags])];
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
  return { colors, families, counts, singleByColor, matrix };
}

export type DyeingTopic = ReturnType<typeof buildDyeingTopic>;
