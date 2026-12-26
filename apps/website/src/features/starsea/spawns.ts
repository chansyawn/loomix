import type { Catalog } from "@loomix/schema/catalog";
import type { GameplayTagIndex } from "@loomix/schema/gameplay-tags";
import type { CreatureSpawn, SpawnVariant, Starsea } from "@loomix/schema/starsea";
import type { Vignettes } from "@loomix/schema/vignettes";
import type { createImageResolver } from "@loomix/schema/assets";

export const mineralTagId = 1627209080;
export const resourceTagIds = [37, 38, 22, 21, mineralTagId];
type Islet = Starsea["islets"][number];
type Templates = Vignettes["templates"];

export function isletResources(islet: Islet, spawns: CreatureSpawn[], tags: GameplayTagIndex) {
  const displayed = new Set(islet.displayedCreatureIds);
  const categories = new Set<number>();
  const matches: SpawnVariant[] = [];
  for (const variant of ["regular", "night"] as const) {
    const remaining = new Set(displayed);
    for (const group of spawns) {
      if (group.variant !== variant) continue;
      for (const { itemId } of group.candidates) {
        if (remaining.delete(itemId)) categories.add(group.tagId);
      }
    }
    if (displayed.size && !remaining.size) matches.push(variant);
  }
  // 矿石图标只标明岛的资源类型。实际使用的矿点组仍未知。
  if (islet.iconStyleId === 6) categories.add(mineralTagId);
  if (!categories.size) return null;
  return {
    categories: Array.from(categories, (id) => {
      const name = tags.get(id).displayName;
      if (!name) throw new Error(`星海资源分类 ${id} 缺少显示名称`);
      return { id, name };
    }),
    variant: matches.length === 1 ? matches[0]! : null,
  };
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

export function creatureSpawnSources(starsea: Starsea, itemId: number, templates: Templates) {
  const sources = starsea.regions.flatMap(({ id, name, creatureSpawns }) =>
    creatureSpawns.flatMap((group) => {
      const candidate = group.candidates.find((entry) => entry.itemId === itemId);
      if (!candidate) return [];
      return [
        {
          region: { id, name },
          tagId: group.tagId,
          variant: group.variant,
          ...spawnShares(candidate, tierTotals(group), templates),
        },
      ];
    }),
  );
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
    const groups = creatureSpawns
      .filter((group) => summary.categories.some((tag) => tag.id === group.tagId))
      .map((group) => {
        const totals = tierTotals(group);
        return {
          tagId: group.tagId,
          variant: group.variant,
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
