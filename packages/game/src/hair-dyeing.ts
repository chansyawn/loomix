import type { HairDyeing } from "@loomix/schema/hair-dyeing";

type FlowerRule = HairDyeing["flowerRules"][number];

// 单花与两种同色花是不同输入。双花交换位置不改变配色。
export function flowerColorKey(first: string, second?: string): string {
  if (second === undefined) return JSON.stringify([first]);
  return JSON.stringify(first <= second ? [first, second] : [second, first]);
}

type FlowerData = Pick<HairDyeing, "flowerInputs" | "flowerRules" | "colorGroups" | "flowerCosts">;

export function createFlowerDyeingIndex(data: FlowerData) {
  const quantities = new Map(data.flowerCosts.map(({ rarity, quantity }) => [rarity, quantity]));
  const groups = new Map(data.colorGroups.map(({ id, unlock }) => [id, unlock]));
  const ordered = data.flowerRules
    .filter((rule) => groups.get(rule.groupId)?.flowerMatchEnabled)
    .sort(
      (left, right) =>
        groups.get(left.groupId)!.sort - groups.get(right.groupId)!.sort || left.id - right.id,
    );
  const rules = new Map<string, FlowerRule>();
  function register(key: string, rule: FlowerRule) {
    if (!rules.has(key)) rules.set(key, rule);
  }
  for (const rule of ordered) {
    if (rule.singleTag) register(flowerColorKey(rule.singleTag), rule);
    if (rule.pairTags) register(flowerColorKey(...rule.pairTags), rule);
  }
  function ruleForColors(first: string, second?: string) {
    return rules.get(flowerColorKey(first, second)) ?? null;
  }
  const tags = new Map(
    data.flowerInputs.map(({ itemId, colorTags }) => {
      if (colorTags.length === 1) return [itemId, colorTags[0]];
      // 双色花先按自身两个颜色标签折算一次，再参与最终配色。
      const rule = ruleForColors(colorTags[0], colorTags[1]);
      return [itemId, rule?.singleTag ?? rule?.outputTag ?? null];
    }),
  );
  function match(firstItemId: number, secondItemId?: number): FlowerRule | null {
    const first = tags.get(firstItemId);
    if (!first || firstItemId === secondItemId) return null;
    if (secondItemId === undefined) return ruleForColors(first);
    const second = tags.get(secondItemId);
    return second ? ruleForColors(first, second) : null;
  }
  return {
    match,
    ruleForColors,
    colorForFlower: (id: number) => tags.get(id) ?? null,
    quantityForRarity: (rarity: number | null) =>
      rarity === null ? undefined : quantities.get(rarity),
  };
}
