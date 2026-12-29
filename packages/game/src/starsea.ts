import type { CreatureSpawn, SpawnVariant, Starsea } from "@loomix/schema/starsea";

type Islet = Starsea["islets"][number];

export function isletSpawnVariant(hour: Islet["lockedHour"]): SpawnVariant {
  return hour === 0 ? "night" : "regular";
}

export function isletGroups(islet: Islet, spawns: readonly CreatureSpawn[]) {
  const displayed = new Set(islet.displayedCreatureIds);
  const variant = isletSpawnVariant(islet.lockedHour);
  return spawns.filter(
    (group) =>
      group.variant === variant && group.candidates.some(({ itemId }) => displayed.has(itemId)),
  );
}

// 矿石图标只标明岛的资源类型。实际使用的矿点组仍未知。
export function hasMinerals(islet: Islet) {
  return islet.iconStyleId === 6;
}

export function levelProbabilities(weights: readonly number[]) {
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  return weights.map((weight) => weight / total);
}

// 第四级与第三级共用生物和花株池。
function resourceTier(levelIndex: number) {
  return Math.min(levelIndex, 2);
}

export function isletSpawnTiers(levelWeights: readonly number[]) {
  const levelsByTier = new Map<number, number[]>();
  levelWeights.forEach((weight, index) => {
    if (!weight) return;
    const tier = resourceTier(index);
    const levels = levelsByTier.get(tier) ?? [];
    levels.push(index + 1);
    levelsByTier.set(tier, levels);
  });
  return Array.from(levelsByTier, ([tier, levels]) => ({ tier, levels }));
}

export function isletFlowerIds(islet: Islet, flowers: Starsea["flowerSpawns"]) {
  if (islet.levelWeights.length < 3 || !islet.displayedSpecialtyIds?.length) return null;
  const displayed = new Set(islet.displayedSpecialtyIds);
  const matches = flowers.filter(({ itemIds }) => itemIds.some((id) => displayed.has(id)));
  if (matches.length !== 1 || !matches[0]!.itemIds.every((id) => displayed.has(id))) return null;
  const { itemIds } = matches[0]!;
  return islet.levelWeights.map((_, index) => itemIds[resourceTier(index)]!);
}

// 名单、搜索词和小栖地状态都不参与分母。每档只在同一类别、同一刷新组内归一化。
function tierTotals({ candidates }: CreatureSpawn) {
  return [0, 1, 2].map((tier) => candidates.reduce((sum, entry) => sum + entry.weights[tier]!, 0));
}

function spawnShares({ weights }: CreatureSpawn["candidates"][number], totals: number[]) {
  return weights.map((weight, tier) => weight / totals[tier]!);
}

export function creatureSpawnChance(group: CreatureSpawn, itemId: number) {
  const candidate = group.candidates.find((entry) => entry.itemId === itemId);
  if (!candidate) return;
  return { shares: spawnShares(candidate, tierTotals(group)), vignetteId: candidate.vignetteId };
}

export function isletCreatureSpawns(islet: Islet, regions: Starsea["regions"]) {
  const spawns = new Map<number, { regionId: number; shares: number[] }[]>();
  for (const region of regions) {
    if (!region.explorationIsletIds.includes(islet.id)) continue;
    // 单岛名单用于选择时段和类别。命中的组还包含只能定位到区域的生物。
    for (const group of isletGroups(islet, region.creatureSpawns)) {
      const totals = tierTotals(group);
      for (const candidate of group.candidates) {
        const sources = spawns.get(candidate.itemId) ?? [];
        sources.push({ regionId: region.id, shares: spawnShares(candidate, totals) });
        spawns.set(candidate.itemId, sources);
      }
    }
  }
  return spawns;
}
