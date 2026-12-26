import assert from "node:assert/strict";
import type { Dataset } from "@loomix/schema/dataset";
import { createGameplayTagIndex } from "@loomix/schema/gameplay-tags";
import { profile } from "../profile.ts";
import type { EvidenceSource, FieldEvidence } from "../extraction/evidence/domain-schema.ts";
import type { RandomPoolRecords } from "../extraction/source/random-pools/model.ts";
import { verifyFieldSources } from "./evidence.ts";

// 用整座星屿的名单比对常规组和黑夜组。两组都覆盖时，不能按单个物品或岛名选组。
function verifyRegions({ starsea, catalog }: Dataset) {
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
    const displayed = explorationIsletIds.flatMap((isletId) => {
      const islet = islets.get(isletId)!;
      assert.equal(
        islet.iconStyleId === 6,
        islet.displayedSpecialtyIds?.some((itemId) => minerals.has(itemId)) ?? false,
        `星屿 ${isletId} 的矿石图标与矿产特产不一致`,
      );
      const ids = islet.displayedCreatureIds ?? [];
      assert.ok(
        byVariant.some((pool) => ids.every((item) => pool.has(item))),
        `星屿 ${isletId} 的生物名单无法由同一类刷新组覆盖`,
      );
      return ids;
    });
    return {
      id,
      displayed,
      codex: `Codex_Galaxy_Starsea_${config.codex}`,
      all: new Set(byVariant.flatMap((group) => [...group])),
    };
  });
  for (const { id, displayed, codex } of regions) {
    const matches = (ids: number[]) =>
      regions.filter(({ all }) => ids.every((item) => all.has(item))).map((region) => region.id);
    assert.deepEqual(matches(displayed), [id], `星海区域 ${id} 的展示名单须唯一匹配区域池`);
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
      [665, 667, 334, 668, 575].map((table) => ({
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
  for (const id of remaining)
    assert.ok(
      byId.get(id)!.every(({ itemId }) => items.get(itemId)?.kind === "flowerPlant"),
      `遗漏星海资源池 ${id}`,
    );
}
