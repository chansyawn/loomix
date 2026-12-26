import assert from "node:assert/strict";
import type { Dataset } from "@loomix/schema/dataset";
import { createGameplayTagIndex } from "@loomix/schema/gameplay-tags";
import { profile } from "../profile.ts";
import type { EvidenceSource, FieldEvidence } from "../extraction/evidence/domain-schema.ts";
import type { RandomPoolRecords } from "../extraction/source/random-pools/model.ts";
import { verifyFieldSources } from "./evidence.ts";

// 独立比对场景锁时、展示名单、图鉴时段和区域套组。
function verifyRegions({ starsea, catalog }: Dataset) {
  const creatures = new Map(
    catalog.items.filter((item) => item.kind === "creature").map((item) => [item.id, item]),
  );
  const islets = new Map(starsea.islets.map((islet) => [islet.id, islet]));
  const minerals = new Set(
    catalog.gathering.flatMap((group) =>
      group.activity === "mining" ? group.rewards.map(({ itemId }) => itemId) : [],
    ),
  );
  const regions = starsea.regions.map(({ id, creatureSpawns, explorationIsletIds }) => {
    const config = profile.starsea.spawnRegions.find((region) => region.id === id);
    assert.ok(config, `星海区域 ${id} 的生物池归属需复核`);
    const byVariant = ["regular", "night"].map(
      (variant) =>
        new Set(
          creatureSpawns
            .filter((group) => group.variant === variant)
            .flatMap((group) => group.candidates.map(({ itemId }) => itemId)),
        ),
    );
    const [day, night] = byVariant;
    const all = new Set([...day, ...night]);
    for (const itemId of all) {
      const expected =
        day.has(itemId) && night.has(itemId)
          ? "Codex_Time_All"
          : day.has(itemId)
            ? "Codex_Time_Day"
            : "Codex_Time_Night";
      const times = creatures.get(itemId)?.activeTimes;
      assert.deepEqual(
        times?.map(({ value }) => value),
        [expected],
        `星海区域 ${id} 生物 ${itemId} 的图鉴时段`,
      );
      const categories = creatureSpawns.filter((group) =>
        group.candidates.some((entry) => entry.itemId === itemId),
      );
      assert.equal(
        new Set(categories.map(({ tagId }) => tagId)).size,
        1,
        `区域 ${id} 生物 ${itemId} 的类别需复核`,
      );
    }
    const displayed = explorationIsletIds.flatMap((isletId) => {
      const islet = islets.get(isletId)!;
      assert.equal(
        islet.iconStyleId === 6,
        islet.displayedSpecialtyIds?.some((itemId) => minerals.has(itemId)) ?? false,
        `星屿 ${isletId} 的矿石图标与矿产特产不一致`,
      );
      const ids = islet.displayedCreatureIds ?? [];
      const pool = islet.lockedHour === 0 ? night : day;
      for (const itemId of ids)
        assert.ok(pool.has(itemId), `星屿 ${isletId} 对应时段的刷新组缺少生物 ${itemId}`);
      return ids;
    });
    return {
      id,
      displayed,
      collectionIds: config.collectionIds,
      codex: `Codex_Galaxy_Starsea_${config.codex}`,
      all,
    };
  });
  for (const { id, displayed, codex, collectionIds } of regions) {
    const matches = (ids: number[]) =>
      regions.filter(({ all }) => ids.every((item) => all.has(item))).map((region) => region.id);
    assert.deepEqual(matches(displayed), [id], `星海区域 ${id} 的展示名单须唯一匹配区域池`);
    for (const collectionId of collectionIds) {
      const collection = catalog.collections.find((item) => item.id === collectionId);
      assert.ok(
        collection?.memberKind === "creature" && collection.memberIds?.length,
        `星海生物套组 ${collectionId} 缺失`,
      );
      for (const itemId of collection.memberIds)
        assert.deepEqual(
          matches([itemId]),
          [id],
          `图鉴套组 ${collectionId} 成员 ${itemId} 的星海归属`,
        );
    }
    const specialties = catalog.items.filter(
      (item) => item.kind === "creature" && item.region?.some(({ value }) => value === codex),
    );
    assert.ok(specialties.length, `星海区域 ${id} 缺少图鉴特产生物`);
    for (const item of specialties)
      assert.deepEqual(matches([item.id]), [id], `图鉴特产生物 ${item.id} 的星海归属`);
  }
}

export function verifyStarseaSpawns(
  dataset: Dataset,
  { references, pools, trackers }: RandomPoolRecords,
  fields: readonly FieldEvidence[],
) {
  const { starsea, gameplayTags, catalog } = dataset;
  verifyRegions(dataset);
  const tags = createGameplayTagIndex(gameplayTags.tags);
  const items = new Map(catalog.items.map((item) => [item.id, item]));
  const byId = new Map(pools.map(({ id, entries }) => [id, entries]));
  const refs = references.filter((ref) => ref.kind === "starsea");
  const remaining = new Set(refs.map(({ poolId }) => poolId));
  for (const region of starsea.regions) {
    const { prefix } = profile.starsea.spawnRegions.find(({ id }) => id === region.id)!;
    verifyFieldSources(
      fields,
      "starsea.regions",
      region.id,
      "creatureSpawns",
      [665, 667, 327, 334, 668, 575].map((table) => ({
        kind: "tableScan",
        file: "prepared/ed.obb",
        table,
      })),
      "unresolved",
      "regional_pool_assignment_inferred",
    );
    assert.equal(region.creatureSpawns.length, 8, `星海区域 ${region.id} 的生物刷新分组需复核`);
    for (const [index, group] of region.creatureSpawns.entries()) {
      const { tagId, variant, candidates } = group;
      const suffix = tags.get(tagId).internalName + (variant === "night" ? "黑夜" : "");
      const matches = refs.filter(
        (ref) => ref.label.endsWith(suffix) && String(ref.poolId).startsWith(String(prefix)),
      );
      const sources: EvidenceSource[] = matches.map((ref) => ref.source);
      const ids = [...new Set(matches.map(({ poolId }) => poolId))].sort((a, b) => a - b);
      assert.equal(ids.length, 3, `星海区域 ${region.id} 的 ${suffix} 档位数`);
      for (const [tier, poolId] of ids.entries()) {
        assert.ok(remaining.delete(poolId) && poolId % 10 === tier, `星海生物池 ${poolId} 的档位`);
        const entries = byId.get(poolId)!;
        assert.equal(entries.length, candidates.length, `星海生物池 ${poolId} 的候选数量`);
        for (const entry of entries) {
          sources.push(entry.source);
          const item = items.get(entry.itemId);
          assert.ok(
            item?.kind === "creature" && tags.select(item.tagIds, tagId).length,
            `星海生物 ${entry.itemId} 的分类不符`,
          );
          const candidate = candidates.find(({ itemId }) => itemId === item.id);
          assert.equal(
            candidate?.weights[tier],
            entry.weight,
            `生物 ${item.id} 在池 ${poolId} 的权重`,
          );
          const tracker = trackers.find(({ id }) => id === entry.trackerId);
          if (tracker) sources.push(tracker.source);
          assert.deepEqual(
            tracker?.condition,
            candidate?.vignetteId
              ? { thresh: 1, habitatRestored: { habitatId: candidate.vignetteId } }
              : undefined,
            `生物 ${item.id} 在池 ${poolId} 的小栖地条件`,
          );
        }
      }
      verifyFieldSources(fields, "starsea.regions", region.id, `creatureSpawns.${index}`, sources);
    }
  }
  for (const group of starsea.mineralSpawns) {
    const matches = refs.filter(
      ({ label }) => label === (group.id === "standard" ? "矿石" : "1品矿石"),
    );
    const poolId = matches[0].poolId;
    assert.ok(remaining.delete(poolId));
    assert.deepEqual(
      matches.map(({ profileId }) => profileId),
      [...new Set(refs.map(({ profileId }) => profileId))],
      "每份星海配置均应引用两类矿点",
    );
    const entries = byId.get(poolId)!;
    assert.deepEqual(
      group.candidates,
      entries.map(({ itemId, weight }) => ({ itemId, weight })),
    );
    verifyFieldSources(
      fields,
      "starsea.mineralSpawns",
      group.id,
      "candidates",
      [...matches, ...entries].map(({ source }) => source),
    );
  }
  for (const { id, itemIds } of starsea.flowerSpawns) {
    const sources: EvidenceSource[] = [245, 327, 334].map((table) => ({
      kind: "tableScan",
      file: "prepared/ed.obb",
      table,
    }));
    const flowerPools = [...remaining].filter((poolId) =>
      byId.get(poolId)!.some(({ itemId }) => {
        const plant = items.get(itemId);
        return plant?.kind === "flowerPlant" && itemIds.includes(plant.harvestItemId);
      }),
    );
    assert.equal(flowerPools.length, 3, `星海花卉套组 ${id} 对应的花株池数量`);
    const matches = refs.filter((ref) => flowerPools.includes(ref.poolId));
    assert.equal(
      new Set(matches.map(({ label }) => label)).size,
      1,
      `星海花卉套组 ${id} 的资源类型`,
    );
    assert.deepEqual(
      matches.map(({ profileId }) => profileId),
      [...new Set(refs.map(({ profileId }) => profileId))],
      `星海花卉套组 ${id} 的配置覆盖`,
    );
    for (const { field2, poolId, source } of matches) {
      const entries = byId.get(poolId)!;
      assert.equal(entries.length, 1);
      const plant = items.get(entries[0].itemId);
      assert.ok(plant?.kind === "flowerPlant");
      assert.equal(
        plant.harvestItemId,
        itemIds[Math.min(field2 ?? 0, 2)],
        `星海花色 ${id} 的档位 ${field2}`,
      );
      sources.push(source, entries[0].source);
      remaining.delete(poolId);
    }
    verifyFieldSources(fields, "starsea.flowerSpawns", id, "itemIds", sources);
  }
  assert.equal(remaining.size, 0, `遗漏星海资源池 ${[...remaining].join(", ")}`);
}
