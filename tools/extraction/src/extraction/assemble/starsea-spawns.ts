import assert from "node:assert/strict";
import { z } from "zod";
import type { Catalog } from "@loomix/schema/catalog";
import type { GameplayTags } from "@loomix/schema/gameplay-tags";
import type { CreatureSpawn, Starsea } from "@loomix/schema/starsea";
import { IdSchema } from "@loomix/schema/common";
import { profile } from "../../profile.ts";
import type { EvidenceSource, FieldEvidence } from "../evidence/domain-schema.ts";
import type { RandomPool, RandomPoolRecords } from "../source/random-pools/model.ts";
import { simpleEntry } from "../source/random-pools/rewards.ts";

const restored = z.strictObject({
  thresh: z.literal(1),
  habitatRestored: z.strictObject({ habitatId: IdSchema }),
});

function spawnEntries(pool: RandomPool, sources: EvidenceSource[]) {
  const byItem = new Map<number, { weight: number; trackerId: number | null }>();
  for (const entry of pool.entries) {
    const { itemId, weight, trackerId } = entry;
    assert.ok(
      entry.policy === 2 &&
        entry.quantity === 1 &&
        weight &&
        !byItem.has(itemId) &&
        entry.field14 === 1 &&
        simpleEntry({ ...entry, field14: null, trackerId: null }),
      `星海资源池 ${pool.id} 的候选 ${itemId} 需复核`,
    );
    sources.push(entry.source);
    byItem.set(itemId, { weight, trackerId });
  }
  return byItem;
}

type ResourceTiers = {
  tiers: Map<number, RandomPool>;
  sources: EvidenceSource[];
};

type SpawnGroup = ResourceTiers & Pick<CreatureSpawn, "tagId" | "variant"> & { regionId: number };

function addTier(
  group: ResourceTiers,
  key: string,
  pool: RandomPool,
  field2: number | null,
  source: EvidenceSource,
) {
  // 表 668 的第四档复用第三档资源，重叠映射必须指向同一池。
  const tier = field2 === 3 ? 2 : (field2 ?? 0);
  const previous = group.tiers.get(tier);
  assert.ok(tier <= 2 && (!previous || previous.id === pool.id), `星海刷新 ${key} 档位冲突`);
  group.tiers.set(tier, pool);
  group.sources.push(source);
}

function creatureCandidates(
  { tiers, sources }: SpawnGroup,
  trackers: RandomPoolRecords["trackers"],
): CreatureSpawn["candidates"] {
  const [first, second, third] = [0, 1, 2].map((tier) => {
    const pool = tiers.get(tier);
    assert.ok(pool, "星海生物刷新缺少档位");
    return spawnEntries(pool, sources);
  });
  assert.ok(first.size === second.size && first.size === third.size, "星海生物各档候选数量不一致");
  // 各档的物品顺序不同，按物品身份合并，逐条核对附加条件。
  return Array.from(first, ([itemId, { weight, trackerId }]) => {
    const b = second.get(itemId);
    const c = third.get(itemId);
    assert.ok(
      b && c && b.trackerId === trackerId && c.trackerId === trackerId,
      `星海生物 ${itemId} 各档候选或条件不一致`,
    );
    let vignetteId = null;
    if (trackerId !== null) {
      const tracker = trackers.find(({ id }) => id === trackerId);
      assert.ok(tracker, `星海生物 ${itemId} 缺少条件 ${trackerId}`);
      vignetteId = restored.parse(tracker.condition).habitatRestored.habitatId;
      sources.push(tracker.source);
    }
    return { itemId, weights: [weight, b.weight, c.weight], vignetteId };
  });
}

export function assembleStarseaSpawns(
  { references, pools, trackers }: Pick<RandomPoolRecords, "references" | "pools" | "trackers">,
  catalog: Pick<Catalog, "items" | "collections">,
  { tags }: GameplayTags,
) {
  const proofs: FieldEvidence[] = [];
  const creatures = new Map<number, CreatureSpawn[]>();
  const minerals: Starsea["mineralSpawns"] = [];
  const byId = new Map(pools.map((pool) => [pool.id, pool]));
  const flowers: Starsea["flowerSpawns"] = [];
  const flowerGroups = new Map<string, ResourceTiers>();
  const harvests = new Map(
    catalog.items
      .filter((item) => item.kind === "flowerPlant")
      .map((item) => [item.id, item.harvestItemId]),
  );
  const groups = new Map<string, SpawnGroup>();
  const refs = references.filter((ref) => ref.kind === "starsea");
  if (!refs.length) return { creatures, minerals, flowers, proofs };

  for (const [label, id] of [
    ["矿石", "standard"],
    ["1品矿石", "rare"],
  ] as const) {
    const matches = refs.filter((ref) => ref.label === label);
    const pool = byId.get(matches[0]?.poolId);
    assert.ok(pool && matches.every((ref) => ref.poolId === pool.id), `星海${label}生成池需复核`);
    const sources: EvidenceSource[] = matches.map((ref) => ref.source);
    const candidates = Array.from(
      spawnEntries(pool, sources),
      ([itemId, { weight, trackerId }]) => {
        assert.equal(trackerId, null, `星海矿点 ${itemId} 出现附加条件`);
        return { itemId, weight };
      },
    );
    minerals.push({ id, candidates });
    proofs.push({
      entity: { collection: "starsea.mineralSpawns", id },
      fieldPath: "candidates",
      ruleId: "client.starsea.mineral_spawns",
      status: "confirmed",
      reasonCode: null,
      sources,
    });
  }

  for (const { label, poolId, field2, source } of refs) {
    if (label === "矿石" || label === "1品矿石") continue;
    const pool = byId.get(poolId);
    assert.ok(pool, `缺少星海资源池 ${poolId}`);
    if (pool.entries.every(({ itemId }) => harvests.has(itemId))) {
      const group = flowerGroups.get(label) ?? { tiers: new Map(), sources: [] };
      addTier(group, label, pool, field2, source);
      flowerGroups.set(label, group);
      continue;
    }
    const region = profile.starsea.spawnRegions.find(
      ({ prefix }) => Math.floor(poolId / 1000) === prefix,
    );
    const match = /(河鱼|海鱼|昆虫|赶海生物)(黑夜)?$/.exec(label);
    const tag = tags.find(({ internalName }) => internalName === match?.[1]);
    assert.ok(region && match && tag, `未知星海刷新类型 ${label} / ${poolId}`);
    const variant = match[2] ? "night" : "regular";
    const key = `${region.id}:${tag.id}:${variant}`;
    const group: SpawnGroup = groups.get(key) ?? {
      regionId: region.id,
      tagId: tag.id,
      variant,
      tiers: new Map(),
      sources: [],
    };
    addTier(group, key, pool, field2, source);
    groups.set(key, group);
  }
  for (const [label, { tiers, sources }] of flowerGroups) {
    function flower(tier: number) {
      const pool = tiers.get(tier);
      assert.ok(pool && pool.entries.length === 1, `星海花株 ${label} 档位 ${tier} 候选需复核`);
      const entry = pool.entries[0];
      assert.ok(
        entry.policy === 2 && entry.quantity === 1 && entry.weight && simpleEntry(entry),
        `星海花株池 ${pool.id} 的生成条件需复核`,
      );
      sources.push(entry.source);
      return harvests.get(entry.itemId)!;
    }
    const itemIds: [number, number, number] = [flower(0), flower(1), flower(2)];
    const matches = catalog.collections.filter(
      (collection) =>
        collection.memberKind === "plant" &&
        itemIds.every((itemId) => collection.memberIds?.includes(itemId)),
    );
    assert.equal(matches.length, 1, `星海花色 ${label} 的套组不唯一或缺失`);
    const id = matches[0].id;
    flowers.push({ id, itemIds });
    proofs.push({
      entity: { collection: "starsea.flowerSpawns", id },
      fieldPath: "itemIds",
      ruleId: "client.starsea.flower_harvest_by_tier",
      status: "confirmed",
      reasonCode: null,
      sources: [
        ...sources,
        { kind: "tableScan", file: "prepared/ed.obb", table: profile.roots.flowerStages },
        { kind: "tableScan", file: "prepared/ed.obb", table: profile.roots.items },
        { kind: "tableScan", file: "prepared/ed.obb", table: profile.roots.ui },
      ],
    });
  }
  for (const group of groups.values()) {
    const { regionId, tagId, variant, sources } = group;
    const spawns = creatures.get(regionId) ?? [];
    const candidates = creatureCandidates(group, trackers);
    proofs.push({
      entity: { collection: "starsea.regions", id: regionId },
      fieldPath: `creatureSpawns.${spawns.length}`,
      ruleId: "client.starsea.regional_pool_weights",
      status: "confirmed",
      reasonCode: null,
      sources,
    });
    spawns.push({ tagId, variant, candidates });
    creatures.set(regionId, spawns);
  }
  // 表内权重有直接来源，整组归属哪个区域则依赖展示名单和图鉴特产的交叉比对。
  for (const regionId of creatures.keys()) {
    proofs.push({
      entity: { collection: "starsea.regions", id: regionId },
      fieldPath: "creatureSpawns",
      ruleId: "client.starsea.region_by_display_and_specialties",
      status: "unresolved",
      reasonCode: "regional_pool_assignment_inferred",
      sources: [
        profile.starsea.regions,
        profile.starsea.islets,
        profile.roots.items,
        profile.roots.ui,
        profile.starsea.resourceProfiles,
        profile.roots.randomPools,
      ].map((table) => ({ kind: "tableScan", file: "prepared/ed.obb", table })),
    });
  }
  return { creatures, minerals, flowers, proofs };
}
