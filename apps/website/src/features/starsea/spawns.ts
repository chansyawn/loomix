import type { Catalog } from "@loomix/schema/catalog";
import type { GameplayTagIndex } from "@loomix/schema/gameplay-tags";
import type { CreatureSpawn, SpawnVariant, Starsea } from "@loomix/schema/starsea";
import type { Vignettes } from "@loomix/schema/vignettes";
import type { createImageResolver } from "@loomix/schema/assets";

export const mineralTagId = 1627209080;
export const resourceTagIds = [37, 38, 22, 21, mineralTagId];
type Islet = Starsea["islets"][number];
type Templates = Vignettes["templates"];

export function isletTime(hour: Islet["lockedHour"]) {
  return hour === 0 ? "night" : "day";
}

export function spawnTime(variant: SpawnVariant | null) {
  return variant === "regular" ? "day" : (variant ?? "");
}

function isletGroups(islet: Islet, spawns: CreatureSpawn[]) {
  const displayed = new Set(islet.displayedCreatureIds);
  const time = isletTime(islet.lockedHour);
  return spawns.filter(
    (group) =>
      spawnTime(group.variant) === time &&
      group.candidates.some(({ itemId }) => displayed.has(itemId)),
  );
}

function resourceCategory(tags: GameplayTagIndex, id: number) {
  const name = tags.get(id).displayName;
  if (!name) throw new Error(`星海资源分类 ${id} 缺少显示名称`);
  return { id, name };
}

export function isletResources(islet: Islet, spawns: CreatureSpawn[], tags: GameplayTagIndex) {
  const categories = isletGroups(islet, spawns).map(({ tagId }) => resourceCategory(tags, tagId));
  // 矿石图标只标明岛的资源类型。实际使用的矿点组仍未知。
  if (islet.iconStyleId === 6) categories.push(resourceCategory(tags, mineralTagId));
  return categories.length ? { categories } : null;
}

export function isletFlowerIds(islet: Islet, flowers: Starsea["flowerSpawns"]) {
  if (islet.levelWeights.length < 3 || !islet.displayedSpecialtyIds?.length) return null;
  const displayed = new Set(islet.displayedSpecialtyIds);
  const matches = flowers.filter(({ itemIds }) => itemIds.some((id) => displayed.has(id)));
  if (matches.length !== 1 || !matches[0]!.itemIds.every((id) => displayed.has(id))) return null;
  const { itemIds } = matches[0]!;
  return islet.levelWeights.map((_, index) => itemIds[Math.min(index, 2)]!);
}

export function regionalCreatures(
  { creatureSpawns, explorationIsletIds }: Starsea["regions"][number],
  islets: ReadonlyMap<number, Islet>,
  tags: GameplayTagIndex,
) {
  const displayed = new Set(
    explorationIsletIds.flatMap((id) => islets.get(id)?.displayedCreatureIds ?? []),
  );
  const extra = new Map<
    number,
    { category: { id: number; name: string }; variant: SpawnVariant | null }
  >();
  for (const { tagId, variant, candidates } of creatureSpawns) {
    const category = resourceCategory(tags, tagId);
    for (const { itemId } of candidates) {
      if (!displayed.has(itemId))
        extra.set(itemId, { category, variant: extra.has(itemId) ? null : variant });
    }
  }
  return extra;
}

function vignetteCondition(templates: Templates, id: number | null) {
  if (id === null) return null;
  const template = templates.find((entry) => entry.id === id);
  if (!template) throw new Error(`找不到星海刷新条件引用的小栖地 ${id}`);
  return { id, name: template.name };
}

// 名单、搜索词和小栖地状态都不参与分母。每档只在同一类别、同一刷新组内归一化。
function tierTotals({ candidates }: CreatureSpawn) {
  return [0, 1, 2].map((tier) => candidates.reduce((sum, entry) => sum + entry.weights[tier]!, 0));
}

function spawnShares(
  { weights, vignetteId }: CreatureSpawn["candidates"][number],
  totals: number[],
  templates: Templates,
) {
  const shares = weights.map((weight, tier) => weight / totals[tier]!);
  return { shares, vignette: vignetteCondition(templates, vignetteId) };
}

export function creatureSpawnSources(
  starsea: Starsea,
  itemId: number,
  templates: Templates,
  tags: GameplayTagIndex,
) {
  const sources = starsea.regions.flatMap(({ id, name, creatureSpawns, explorationIsletIds }) => {
    const byCategory = new Map<
      number,
      (ReturnType<typeof spawnShares> & { variant: SpawnVariant | null })[]
    >();
    for (const group of creatureSpawns) {
      const candidate = group.candidates.find((entry) => entry.itemId === itemId);
      if (!candidate) continue;
      const weights = byCategory.get(group.tagId) ?? [];
      const { shares, vignette } = spawnShares(candidate, tierTotals(group), templates);
      const identical = weights.find(
        (row) =>
          row.vignette?.id === vignette?.id &&
          row.shares.every((share, index) => share === shares[index]),
      );
      if (identical) identical.variant = null;
      else weights.push({ variant: group.variant, shares, vignette });
      byCategory.set(group.tagId, weights);
    }
    return Array.from(byCategory, ([tagId, weights]) => ({
      region: { id, name },
      category: resourceCategory(tags, tagId),
      isletCount: starsea.islets.filter(
        (islet) =>
          explorationIsletIds.includes(islet.id) &&
          isletGroups(islet, creatureSpawns).some(
            (group) =>
              group.tagId === tagId && group.candidates.some((entry) => entry.itemId === itemId),
          ),
      ).length,
      weights,
    }));
  });
  return sources.length ? sources : undefined;
}

export function isletCreatureSpawns(
  islet: Islet,
  regions: Starsea["regions"],
  tags: GameplayTagIndex,
  templates: Templates,
) {
  return regions.flatMap(({ id, name, explorationIsletIds, creatureSpawns }) => {
    if (!explorationIsletIds.includes(islet.id)) return [];
    const summary = isletResources(islet, creatureSpawns, tags);
    if (!summary) return [];
    const groups = isletGroups(islet, creatureSpawns).map((group) => {
      const totals = tierTotals(group);
      return {
        tagId: group.tagId,
        candidates: group.candidates.map((candidate) => ({
          itemId: candidate.itemId,
          ...spawnShares(candidate, totals, templates),
        })),
      };
    });
    return [{ id, name, ...summary, groups }];
  });
}

export function mineralSpawnGroups(
  groups: Starsea["mineralSpawns"],
  catalog: Catalog,
  image: ReturnType<typeof createImageResolver>,
) {
  return groups.map(({ id, candidates }) => {
    const total = candidates.reduce((sum, item) => sum + item.weight, 0);
    return {
      id,
      candidates: candidates.map(({ itemId, weight }) => {
        const item = catalog.items.find((item) => item.id === itemId);
        if (!item) throw new Error(`找不到星海矿点 ${itemId}`);
        return { id: itemId, name: item.name, image: image(item.image), share: weight / total };
      }),
    };
  });
}
