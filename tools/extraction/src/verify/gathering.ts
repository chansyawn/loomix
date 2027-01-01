import assert from "node:assert/strict";
import type { Gathering, GatheringReward } from "@loomix/schema/catalog";
import { z } from "zod";
import type { EvidenceSource, FieldProvenance } from "../extraction/evidence/domain-schema.ts";
import { fieldSource } from "../extraction/evidence/table.ts";
import type { DiggingRule } from "../extraction/source/catalog/digging.ts";
import type { readFixedConfig } from "../extraction/source/decode/config-assets.ts";
import type { Tables } from "../extraction/source/decode/tables.ts";
import type { RandomPool, RandomPoolRecords } from "../extraction/source/random-pools/model.ts";
import { profile } from "../profile.ts";
import { verifyFieldSources } from "./evidence.ts";

const partyConfig = z.object({
  id: z.literal(8024),
  taskeffects: z.looseObject({ $type: z.string() }).array(),
});

// 从公布的等级反查露卡树成长节点，再用常规配置和任务效果分别核对规则与池的配对。
export function verifyDiggingRules(
  rules: readonly DiggingRule[],
  tables: Tables,
  party: ReturnType<typeof readFixedConfig>,
) {
  const levels = tables.byId(profile.gathering.planetTreeLevels);
  const unlocks = tables.byId(profile.gathering.planetTreeUnlocks);
  assert.deepEqual(
    rules.map(({ trigger }) => trigger.kind).sort(),
    ["lucaTreeLevel", "meteorShowerPartyEnd"],
    "主星土包触发条件覆盖",
  );
  for (const { trigger, ruleId, poolId } of rules) {
    const regular = trigger.kind === "lucaTreeLevel";
    const level = levels.get(regular ? trigger.level : trigger.storyLevel);
    assert.ok(level, "缺少土包触发等级");
    for (const column of [4, 5]) {
      const unlock = unlocks.get(Number(tables.string(level, column)));
      assert.ok(unlock, "缺少露卡树成长节点");
      assert.equal(tables.text(unlock, 3), regular ? "地形：土包" : "流星雨景观");
    }
    if (regular) {
      const settings = tables.byId(profile.gathering.planetSettings);
      const parts = tables.string(settings.get(30)!, 2)?.split(",");
      assert.ok(parts && parts[2] === String(poolId) && parts[4] === String(ruleId));
      continue;
    }
    const { taskeffects } = partyConfig.parse(party.data);
    const type = "miHoYo.HYG.HYGProtoTool.ReplaceBuriedPitSpawnerToday, Assembly-CSharp";
    assert.deepEqual(
      taskeffects.filter((effect) => effect.$type === type),
      [{ $type: type, ecologyId: ruleId, randomPoolId: poolId }],
      "结束聚会当天的土包规则与奖励池",
    );
  }
}

// 随机池记录已独立回查冻结表。反向从矿点追溯每条可达的生成路径。
function mineralSources(id: number, { pools, ecology, references }: RandomPoolRecords) {
  const sources: EvidenceSource[] = [];
  for (const pool of pools) {
    const entries = pool.entries.filter((entry) => entry.itemId === id);
    if (!entries.length) continue;
    for (const ref of references) {
      if (ref.poolId !== pool.id) continue;
      if (ref.kind === "starsea") sources.push(ref.source, ...entries.map((entry) => entry.source));
      if (ref.kind !== "ecology") continue;
      for (const mapping of ecology.mappings) {
        if (mapping.selectionId !== ref.selectionId) continue;
        const rule = ecology.rules.find((rule) => rule.id === mapping.ruleId);
        if (rule?.entityType === "ID_TYPE_STONE" && rule.action === "ECOLOGY_ACTION_SPAWN")
          sources.push(
            rule.source,
            mapping.source,
            ref.source,
            ...entries.map((entry) => entry.source),
          );
      }
    }
  }
  return sources;
}

function verifyDropConditions(
  group: Gathering,
  entries: RandomPool["entries"],
  tables: Tables,
  main: ReturnType<Tables["byId"]>,
  sources: EvidenceSource[],
): { weighted: boolean; dailyDropLimit?: GatheringReward["dailyDropLimit"] } {
  const marked = entries.filter((row) =>
    [row.field6, row.field7, row.trackerId, row.tier, row.field14, row.limitCode].some(
      (value) => value !== null,
    ),
  );
  if (!marked.length) return { weighted: true };
  if (marked.length === entries.length || entries.some((row) => row.quantity !== 1))
    return { weighted: false };

  const types = entries.map((entry) => {
    const row = main.get(entry.itemId)!;
    sources.push(fieldSource(row, [0, 2]));
    return tables.uint(row, 2);
  });
  if (
    marked.some((row) =>
      [row.field7, row.trackerId, row.tier, row.field14].some((value) => value !== null),
    )
  )
    return { weighted: false };
  if (
    group.activity === "mining" &&
    types.every((type) => type === 8) &&
    marked.every((row) => row.field6 === 1 && row.limitCode === null)
  )
    return { weighted: true };
  if (
    group.activity === "felling" &&
    marked.every((row) => row.field6 === null && row.limitCode === 1) &&
    entries.every((row, index) => types[index] === (marked.includes(row) ? 19 : 8))
  ) {
    const limit = tables.rows(profile.roots.itemDropLimits).find((row) => tables.id(row) === 1);
    assert.ok(limit, `缺少砍树限制配置 ${group.id}`);
    const count = tables.uint(limit, 2);
    assert.equal(tables.uint(limit, 1), 2, `砍树限制需复核 ${group.id}`);
    assert.equal(count, 2, `砍树限制需复核 ${group.id}`);
    sources.push(fieldSource(limit, [0, 1, 2]));
    return { weighted: true, dailyDropLimit: { groupId: tables.id(limit), count } };
  }
  return { weighted: false };
}

function verifyRewards(
  group: Gathering,
  entries: RandomPool["entries"],
  { weighted, dailyDropLimit }: ReturnType<typeof verifyDropConditions>,
) {
  const remaining = new Set(entries);
  const rewards: readonly GatheringReward[] = group.rewards;
  for (const reward of rewards) {
    const label = `${group.id} 奖励 ${reward.itemId}`;
    const matches = [...remaining].filter(
      (entry) => entry.itemId === reward.itemId && entry.quantity === reward.quantity,
    );
    assert.ok(
      matches.length && matches.every((entry) => entry.policy === 2 && entry.weight),
      label,
    );
    for (const entry of matches) {
      assert.equal(
        reward.specialDrop,
        weighted && entry.field6 === 1 ? true : undefined,
        `特殊掉落不符 ${label}`,
      );
      assert.deepEqual(
        reward.dailyDropLimit,
        entry.limitCode === null ? undefined : dailyDropLimit,
        `每日掉落限制不符 ${label}`,
      );
      remaining.delete(entry);
    }
    assert.equal(
      reward.weight,
      weighted ? matches.reduce((sum, entry) => sum + entry.weight!, 0) : null,
      `基础权重不符 ${label}`,
    );
  }
  assert.equal(remaining.size, 0, `采集奖励不完整 ${group.id}`);
}

export function verifyGathering(
  groups: readonly Gathering[],
  records: RandomPoolRecords,
  evidence: readonly FieldProvenance[],
  tables: Tables,
  diggingRules: readonly DiggingRule[],
) {
  const targets = new Set<string>();
  const main = tables.byId(profile.roots.items);
  for (const ref of records.references) {
    if (ref.kind !== "mining" && ref.kind !== "felling" && ref.kind !== "digging") continue;
    const sources: EvidenceSource[] = [ref.source];
    if (ref.kind === "mining") {
      const paths = mineralSources(ref.itemId, records);
      if (!paths.length) continue;
      const row = main.get(ref.itemId)!;
      assert.equal(tables.uint(row, 2), 15);
      sources.push(fieldSource(row, [0, 2]), ...paths);
    }
    if (ref.kind === "digging") {
      const rule = records.ecology.rules.find((rule) => rule.id === ref.ruleId)!;
      if (
        rule.sourceType !== "ECOLOGY_SOURCE_MAIN_LAND_BURIED_PIT" ||
        rule.action !== "ECOLOGY_ACTION_SPAWN"
      )
        continue;
      assert.equal(rule.entityType, "ID_TYPE_PROP_PIT");
      sources.push(rule.source);
    }
    const group = groups.find((group) =>
      group.activity === "digging"
        ? ref.kind === "digging" && group.ruleId === ref.ruleId
        : group.activity === ref.kind && group.itemId === ref.itemId,
    );
    assert.ok(group, `缺少采集来源 ${ref.kind}:${ref.poolId}`);
    assert.ok(!targets.has(group.id), `重复采集来源 ${group.id}`);
    targets.add(group.id);
    if (group.activity === "digging") {
      const rule = diggingRules.find((entry) => entry.ruleId === group.ruleId);
      assert.ok(rule && rule.poolId === ref.poolId, `土包奖励池不匹配 ${group.id}`);
      assert.deepEqual(group.trigger, rule.trigger, `土包触发条件 ${group.id}`);
      sources.push(...rule.sources);
    } else {
      assert.ok(ref.kind !== "digging");
      assert.equal(group.gatherCount, ref.gatherCount, `常规采集次数 ${group.id}`);
      if (group.activity === "mining") {
        const rows = tables.rows(profile.roots.ui).filter((row) => tables.id(row) === group.itemId);
        assert.ok(
          rows.length && rows.every((row) => tables.uint(row, 10) === group.gatherCount),
          `矿点采集次数与物品配置不一致 ${group.id}`,
        );
      }
    }
    const entries = records.pools.find((pool) => pool.id === ref.poolId)!.entries;
    const conditions = verifyDropConditions(group, entries, tables, main, sources);
    verifyRewards(group, entries, conditions);
    verifyFieldSources(evidence, "catalog.gathering", group.id, "$", [
      ...sources,
      ...entries.map((entry) => entry.source),
    ]);
  }
  assert.equal(groups.length, targets.size, "采集来源范围");
  assert.equal(
    groups.filter((group) => group.activity === "digging").length,
    diggingRules.length,
    "主星土包规则覆盖",
  );
}
