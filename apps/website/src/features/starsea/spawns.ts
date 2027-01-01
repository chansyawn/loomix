import {
  creatureSpawnChance,
  hasMinerals,
  isletGroups,
  isletSpawnVariant,
} from "@loomix/game/starsea";
import type { GameplayTagIndex } from "@loomix/schema/gameplay-tags";
import type { CreatureSpawn, SpawnVariant, Starsea } from "@loomix/schema/starsea";
import type { Vignettes } from "@loomix/schema/vignettes";

export const mineralTagId = 1627209080;
export const resourceTagIds = [37, 38, 22, 21, mineralTagId];
type Islet = Starsea["islets"][number];
type Templates = Vignettes["templates"];

export function isletTime(hour: Islet["lockedHour"]) {
  return isletSpawnVariant(hour) === "regular" ? "day" : "night";
}

export function spawnTime(variant: SpawnVariant | null) {
  return variant === "regular" ? "day" : (variant ?? "");
}

function resourceCategory(tags: GameplayTagIndex, id: number) {
  const name = tags.get(id).displayName;
  if (!name) throw new Error(`星海资源分类 ${id} 缺少显示名称`);
  return { id, name };
}

export function isletResources(islet: Islet, spawns: CreatureSpawn[], tags: GameplayTagIndex) {
  const categories = isletGroups(islet, spawns).map(({ tagId }) => resourceCategory(tags, tagId));
  if (hasMinerals(islet)) categories.push(resourceCategory(tags, mineralTagId));
  return categories.length ? { categories } : null;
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

export function creatureSpawnSources(
  starsea: Starsea,
  itemId: number,
  templates: Templates,
  tags: GameplayTagIndex,
) {
  const sources = starsea.regions.flatMap(({ id, name, creatureSpawns, explorationIsletIds }) => {
    const byCategory = new Map<
      number,
      {
        variant: SpawnVariant | null;
        shares: number[];
        vignette: ReturnType<typeof vignetteCondition>;
      }[]
    >();
    for (const group of creatureSpawns) {
      const candidate = creatureSpawnChance(group, itemId);
      if (!candidate) continue;
      const weights = byCategory.get(group.tagId) ?? [];
      const { shares } = candidate;
      const vignette = vignetteCondition(templates, candidate.vignetteId);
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
      categoryIsletCount: starsea.islets.filter(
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
